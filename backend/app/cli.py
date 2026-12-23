"""Setup commands: `python -m app.cli seed` and `python -m app.cli create-admin`."""

import argparse
import getpass
import json
import os
import sys
import uuid

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from .content.permissions import PERMISSIONS, ROLES
from .content.resources import RESOURCES
from .content.sections import PAGES, SETTINGS
from .core.config import REPO_DIR, get_settings
from .core.db import SessionLocal
from .core.errors import ApiError
from .core.security import MIN_PASSWORD, hash_password
from .models import (
    FormDefinition,
    FormSubmission,
    MediaAsset,
    MediaFolder,
    NavigationItem,
    NavigationMenu,
    Page,
    PageSection,
    Permission,
    Role,
    Service,
    SiteSetting,
    User,
)
from .services import forms, media, related
from .services import publishing as pub


def sync_roles(db: Session) -> None:
    for code, label, area in PERMISSIONS:
        db.merge(Permission(code=code, label=label, area=area))
    db.flush()
    known = {p.code: p for p in db.scalars(select(Permission))}
    for key, (name, codes) in ROLES.items():
        if not db.scalar(select(Role).where(Role.key == key)):
            db.add(Role(key=key, name=name, permissions=[known[c] for c in codes]))
    db.flush()


class Seeder:
    def __init__(self, db: Session):
        self.db = db
        self.data = json.loads((get_settings().content_dir / "seed.json").read_text())
        self.media: dict[str, str] = {}
        self.folders: dict[str, MediaFolder] = {}
        self.items: dict[str, str] = {}

    def asset(self, key: str) -> str:
        if key not in self.media:
            entry = self.data["media"][key]
            name = entry["folder"]
            folder = self.folders.get(name) or self.db.scalar(select(MediaFolder).where(MediaFolder.name == name))
            if not folder:
                folder = MediaFolder(id=uuid.uuid4(), name=name)
                self.db.add(folder)
                self.db.flush()
            self.folders[name] = folder
            with (REPO_DIR / entry["file"]).open("rb") as file:
                created = media.ingest(self.db, file, entry["file"], None, alt=entry["alt"], folder_id=folder.id)
            self.media[key] = str(created.id)
        return self.media[key]

    def resolve(self, value):
        if isinstance(value, dict):
            return {k: self.resolve(v) for k, v in value.items()}
        if isinstance(value, list):
            return [self.resolve(v) for v in value]
        if isinstance(value, str):
            if value.startswith("asset:"):
                return self.asset(value.removeprefix("asset:"))
            if value.startswith(("client:", "project:")):
                return self.items[value]
        return value

    def catalog(self, key: str, prefix: str, name: str) -> None:
        res = RESOURCES[key]
        for i, row in enumerate(self.data[key]):
            # related work can point at projects, so it is added once those exist
            entry = {k: v for k, v in row.items() if k != "related"}
            obj = res.model(id=uuid.uuid4(), position=i)
            with self.db.no_autoflush:
                pub.apply(self.db, obj, res, self.resolve(entry))
            self.db.add(obj)
            self.db.flush()
            pub.publish_resource(self.db, None, res, obj)
            self.items[f"{prefix}:{entry[name]}"] = str(obj.id)

    def run(self) -> None:
        for key, prefix, name in (
            ("services", "service", "slug"),
            ("projects", "project", "slug"),
            ("clients", "client", "name"),
        ):
            self.catalog(key, prefix, name)
        for entry in self.data["services"]:
            service = self.db.get(Service, uuid.UUID(self.items[f"service:{entry['slug']}"]))
            related.save(self.db, None, service, self.resolve(entry["related"]))
            self.db.flush()
            related.publish(self.db, None, service)
        waiting = []
        for slug, spec in PAGES.items():
            page = Page(id=uuid.uuid4(), slug=slug, name=spec.name, path=spec.path)
            self.db.add(page)
            for i, section in enumerate(spec.sections):
                raw = self.resolve(self.data["pages"][slug].get(section.key, {}))
                data = pub.checked(self.db, section.fields, pub.restored(section.fields, raw), strict=False)
                row = PageSection(
                    id=uuid.uuid4(),
                    page=page,
                    key=section.key,
                    draft=data,
                    position=i,
                    published_position=i,
                    is_visible=True,
                    version=1,
                )
                self.db.add(row)
                self.db.flush()
                try:
                    pub.publish_section(self.db, None, row)
                except ApiError:
                    waiting.append(row)  # the hero waits for its video
        for key, spec in SETTINGS.items():
            value = pub.checked(self.db, spec.fields, self.resolve(self.data["settings"][key]), strict=True)
            self.db.add(SiteSetting(key=key, value=value, version=1))
        for key, menu in self.data["navigation"].items():
            items = [NavigationItem(**item, position=i) for i, item in enumerate(menu["items"])]
            self.db.add(NavigationMenu(key=key, name=menu["name"], items=items))
        self.db.commit()
        self.finish(waiting)

    def finish(self, waiting: list[PageSection]) -> None:
        if not waiting:
            return
        from .worker import run_one

        print("Processing the homepage video. This takes a minute or two.")
        while self.db.scalar(select(MediaAsset.id).where(MediaAsset.status.in_(("uploaded", "processing")))):
            self.db.commit()
            if not run_one():
                break
        self.db.expire_all()
        for row in waiting:
            pub.publish_section(self.db, None, row)
        self.db.commit()


def seed() -> None:
    with SessionLocal() as db:
        sync_roles(db)
        db.commit()
        if db.scalar(select(Page.id).limit(1)):
            sync_sections(db)
            sync_forms(db)
            print("The website content is already in place. Nothing was overwritten.")
            return
        Seeder(db).run()
        sync_forms(db)
        print("Added the current website content.")


def sync_sections(db: Session) -> None:
    """Adds sections that a newer release introduced, without touching existing content."""
    pages = {p.slug: p for p in db.scalars(select(Page))}
    for slug, spec in PAGES.items():
        page = pages.get(slug) or Page(id=uuid.uuid4(), slug=slug, name=spec.name, path=spec.path)
        db.add(page)
        have = {s.key for s in page.sections}
        for i, section in enumerate(spec.sections):
            if section.key not in have:
                db.add(
                    PageSection(
                        page=page,
                        key=section.key,
                        draft=pub.restored(section.fields, {}),
                        position=i,
                        published_position=i,
                    )
                )
    for key, spec in SETTINGS.items():
        if not db.get(SiteSetting, key):
            db.add(SiteSetting(key=key, value=pub.restored(spec.fields, {})))
    db.commit()


def sync_forms(db: Session) -> None:
    """Adds the contact forms from content/forms.json, once. After that they belong to the admin panel."""
    if db.scalar(select(FormDefinition.id).limit(1)):
        return
    page = db.scalar(select(Page).where(Page.slug == "contact"))
    sections = {s.key: s for s in page.sections} if page else {}
    # the headings were page text before forms could be edited; keep what was written there
    old = sections.get("forms")
    written = (old.published or old.draft) if old else {}
    for i, entry in enumerate(json.loads((get_settings().content_dir / "forms.json").read_text())):
        # the file names fields by key, so no ids need to be made up by hand
        ids = {f["id"]: str(uuid.uuid4()) for f in entry["fields"]}
        slug = entry["slug"]
        data = entry | {
            "heading": written.get(f"{slug}_heading") or entry["heading"],
            "intro": written.get(f"{slug}_text") or entry["intro"],
            "fields": [f | {"id": ids[f["id"]]} for f in entry["fields"]],
            "guided": {
                "steps": [s | {"fields": [ids[f] for f in s["fields"]]} for s in entry["guided"]["steps"]],
            },
        }
        form = FormDefinition(id=uuid.uuid4(), slug=slug, version=0, published_version=0, position=i)
        with db.no_autoflush:
            forms.save(db, None, form, data)
        db.add(form)
        db.flush()
        forms.publish(db, None, form)
        db.execute(
            update(FormSubmission)
            .where(FormSubmission.kind == slug, FormSubmission.form_id.is_(None))
            .values(form_id=form.id)
        )
    if old:
        db.delete(old)
    if (guided := sections.get("guided")) and guided.published is None:
        pub.publish_section(db, None, guided)
    db.commit()


def create_admin(email: str, name: str) -> None:
    password = os.environ.get("TF_ADMIN_PASSWORD") or getpass.getpass(
        f"Password (at least {MIN_PASSWORD} characters): "
    )
    if len(password) < MIN_PASSWORD:
        sys.exit(f"Use at least {MIN_PASSWORD} characters.")
    with SessionLocal() as db:
        sync_roles(db)
        if db.scalar(select(User.id).where(User.email == email.lower())):
            sys.exit("This email is already used.")
        role = db.scalars(select(Role).where(Role.key == "super_admin")).one()
        db.add(User(email=email.lower(), name=name, password_hash=hash_password(password), role_id=role.id))
        db.commit()
    print(f"Created Super Admin {email}.")


def main() -> None:
    parser = argparse.ArgumentParser(prog="python -m app.cli")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("seed", help="add roles and the current website content")
    admin = commands.add_parser("create-admin", help="add a Super Admin")
    admin.add_argument("--email", required=True)
    admin.add_argument("--name", required=True)
    args = parser.parse_args()
    if args.command == "seed":
        seed()
    else:
        create_admin(args.email, args.name)


if __name__ == "__main__":
    main()
