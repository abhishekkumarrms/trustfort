"""related work and forms

Revision ID: 9afd6842ec6a
Revises: dcef2e87e613
"""

import json
import re
import uuid

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "9afd6842ec6a"
down_revision = "dcef2e87e613"
branch_labels = None
depends_on = None

# The questions of the three forms before they could be edited, for the enquiries already received.
QUESTIONS = {
    "project": (
        "Project enquiry",
        [
            ("name", "Full name", "text"),
            ("company", "Company / organisation", "text"),
            ("email", "Work email", "email"),
            ("phone", "Mobile / WhatsApp", "phone"),
            ("type", "Project type", "select"),
            ("city", "Project city", "text"),
            ("date", "Tentative date", "date"),
            ("budget", "Indicative budget", "select"),
            ("brief", "Project brief", "textarea"),
            ("file", "Upload brief or reference files", "file"),
        ],
    ),
    "vendor": (
        "Vendor registration",
        [
            ("company", "Company / firm name", "text"),
            ("contact", "Contact person", "text"),
            ("email", "Business email", "email"),
            ("phone", "Mobile / WhatsApp", "phone"),
            ("category", "Vendor category", "select"),
            ("city", "Base city", "text"),
            ("coverage", "States / regions served", "text"),
            ("experience", "Years in business", "number"),
            ("gst", "GST number", "text"),
            ("udyam", "Udyam / MSME number", "text"),
            ("capabilities", "Capabilities and capacity", "textarea"),
            ("website", "Website / portfolio link", "url"),
            ("documents", "Company profile and documents", "file"),
        ],
    ),
    "career": (
        "Career application",
        [
            ("name", "Full name", "text"),
            ("phone", "Mobile number", "phone"),
            ("email", "Email address", "email"),
            ("city", "Current city", "text"),
            ("department", "Department", "select"),
            ("experience", "Total experience", "select"),
            ("organisation", "Current organisation", "text"),
            ("availability", "Availability / notice period", "text"),
            ("portfolio", "LinkedIn / portfolio / showreel", "url"),
            ("introduction", "Short introduction", "textarea"),
            ("cv", "Upload CV", "file"),
        ],
    ),
}
PERMISSIONS = {"forms.edit": "Build and edit contact forms", "forms.publish": "Publish contact forms"}


def snapshots(db) -> None:
    for kind, (name, fields) in QUESTIONS.items():
        data = {"name": name, "fields": [{"key": k, "label": label, "type": t} for k, label, t in fields]}
        db.execute(
            sa.text("UPDATE form_submissions SET form_snapshot = CAST(:data AS jsonb) WHERE kind = :kind"),
            {"data": json.dumps(data), "kind": kind},
        )


def permissions(db) -> None:
    """New permissions for the roles that already exist. Super Admin has every permission in code."""
    for code, label in PERMISSIONS.items():
        db.execute(
            sa.text("INSERT INTO permissions (code, label, area) VALUES (:c, :l, 'Enquiries') ON CONFLICT DO NOTHING"),
            {"c": code, "l": label},
        )
        db.execute(
            sa.text(
                "INSERT INTO role_permissions (role_id, permission_code) SELECT id, :c FROM roles "
                "WHERE key IN ('super_admin', 'administrator') ON CONFLICT DO NOTHING"
            ),
            {"c": code},
        )


def related_work(db) -> None:
    """The plain names under "Related work" become items that can hold a picture."""

    def items(titles: list[str], ids: dict[str, str]) -> list[dict]:
        out, used = [], set()
        for title in dict.fromkeys(titles):
            base = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:100] or "item"
            slug, n = base, 2
            while slug in used:
                slug, n = f"{base}-{n}", n + 1
            used.add(slug)
            item_id = ids.setdefault(title, str(uuid.uuid4()))
            out.append(
                {"id": item_id, "title": title, "slug": slug, "image": None, "alt": "", "project": None}
                | {"is_active": True}
            )
        return out

    for service_id, draft, live, at in db.execute(
        sa.text("SELECT id, related, published->'related', published_at FROM services")
    ).all():
        ids: dict[str, str] = {}
        for i, item in enumerate(items(draft or [], ids)):
            db.execute(
                sa.text(
                    "INSERT INTO service_related_work (id, service_id, title, slug, position) "
                    "VALUES (:id, :service, :title, :slug, :i)"
                ),
                {"id": item["id"], "service": service_id, "title": item["title"], "slug": item["slug"], "i": i},
            )
        if live is not None:
            db.execute(
                sa.text(
                    "UPDATE services SET related_published = CAST(:data AS jsonb), related_published_at = :at, "
                    "published = published - 'related' WHERE id = :id"
                ),
                {"data": json.dumps(items(live, ids)), "at": at, "id": service_id},
            )


def upgrade() -> None:
    # ### commands auto generated by Alembic - please adjust! ###
    op.create_table(
        "form_definitions",
        sa.Column("slug", sa.String(length=40), nullable=False),
        sa.Column("name", sa.String(length=80), nullable=False),
        sa.Column("title", sa.String(length=60), nullable=False),
        sa.Column("description", sa.String(length=300), nullable=False),
        sa.Column("heading", sa.String(length=80), nullable=False),
        sa.Column("intro", sa.Text(), nullable=False),
        sa.Column("consent", sa.Text(), nullable=False),
        sa.Column("submit_label", sa.String(length=60), nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default="true", nullable=False),
        sa.Column("guided_config", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("published_version", sa.Integer(), server_default="0", nullable=False),
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("status", sa.String(length=16), server_default="draft", nullable=False),
        sa.Column("published", postgresql.JSONB(none_as_null=True, astext_type=sa.Text()), nullable=True),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("position", sa.Integer(), server_default="0", nullable=False),
        sa.Column("version", sa.Integer(), server_default="1", nullable=False),
        sa.Column("created_by_id", sa.UUID(), nullable=True),
        sa.ForeignKeyConstraint(
            ["created_by_id"], ["users.id"], name=op.f("fk_form_definitions_created_by_id_users"), ondelete="SET NULL"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_form_definitions")),
        sa.UniqueConstraint("slug", name=op.f("uq_form_definitions_slug")),
    )
    op.create_index(op.f("ix_form_definitions_created_by_id"), "form_definitions", ["created_by_id"], unique=False)
    op.create_index(op.f("ix_form_definitions_published_at"), "form_definitions", ["published_at"], unique=False)
    op.create_index(op.f("ix_form_definitions_status"), "form_definitions", ["status"], unique=False)
    op.create_table(
        "form_fields",
        sa.Column("form_id", sa.UUID(), nullable=False),
        sa.Column("field_key", sa.String(length=40), nullable=False),
        sa.Column("label", sa.String(length=120), nullable=False),
        sa.Column("field_type", sa.String(length=20), nullable=False),
        sa.Column("placeholder", sa.String(length=160), nullable=False),
        sa.Column("help_text", sa.String(length=300), nullable=False),
        sa.Column("is_required", sa.Boolean(), nullable=False),
        sa.Column("is_enabled", sa.Boolean(), nullable=False),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("default_value", sa.String(length=300), nullable=False),
        sa.Column("validation_config", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("options_config", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("conditional_config", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(
            ["form_id"],
            ["form_definitions.id"],
            name=op.f("fk_form_fields_form_id_form_definitions"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_form_fields")),
        sa.UniqueConstraint(
            "form_id", "field_key", deferrable=True, initially="DEFERRED", name=op.f("uq_form_fields_form_id")
        ),
    )
    op.create_index(op.f("ix_form_fields_form_id"), "form_fields", ["form_id"], unique=False)
    op.create_table(
        "form_revisions",
        sa.Column("form_id", sa.UUID(), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("data", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("replaced_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("user_id", sa.UUID(), nullable=True),
        sa.Column("user_name", sa.String(length=120), nullable=False),
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(
            ["form_id"],
            ["form_definitions.id"],
            name=op.f("fk_form_revisions_form_id_form_definitions"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"], ["users.id"], name=op.f("fk_form_revisions_user_id_users"), ondelete="SET NULL"
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_form_revisions")),
        sa.UniqueConstraint("form_id", "version", name=op.f("uq_form_revisions_form_id")),
    )
    op.create_table(
        "service_related_work",
        sa.Column("service_id", sa.UUID(), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("slug", sa.String(length=120), nullable=False),
        sa.Column("image_id", sa.UUID(), nullable=True),
        sa.Column("alt", sa.String(length=300), server_default="", nullable=False),
        sa.Column("project_id", sa.UUID(), nullable=True),
        sa.Column("position", sa.Integer(), server_default="0", nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default="true", nullable=False),
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(
            ["image_id"],
            ["media_assets.id"],
            name=op.f("fk_service_related_work_image_id_media_assets"),
            ondelete="RESTRICT",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_service_related_work_project_id_projects"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["service_id"],
            ["services.id"],
            name=op.f("fk_service_related_work_service_id_services"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_service_related_work")),
        sa.UniqueConstraint(
            "service_id", "slug", deferrable=True, initially="DEFERRED", name=op.f("uq_service_related_work_service_id")
        ),
    )
    op.create_index(op.f("ix_service_related_work_image_id"), "service_related_work", ["image_id"], unique=False)
    op.create_index(op.f("ix_service_related_work_project_id"), "service_related_work", ["project_id"], unique=False)
    op.create_index(op.f("ix_service_related_work_service_id"), "service_related_work", ["service_id"], unique=False)
    op.add_column("form_submissions", sa.Column("form_id", sa.UUID(), nullable=True))
    op.add_column("form_submissions", sa.Column("form_version", sa.Integer(), nullable=True))
    op.add_column(
        "form_submissions",
        sa.Column("form_snapshot", postgresql.JSONB(astext_type=sa.Text()), server_default="{}", nullable=False),
    )
    op.alter_column(
        "form_submissions",
        "kind",
        existing_type=sa.VARCHAR(length=20),
        type_=sa.String(length=40),
        existing_nullable=False,
    )
    op.create_index(op.f("ix_form_submissions_form_id"), "form_submissions", ["form_id"], unique=False)
    op.create_foreign_key(
        op.f("fk_form_submissions_form_id_form_definitions"),
        "form_submissions",
        "form_definitions",
        ["form_id"],
        ["id"],
        ondelete="SET NULL",
    )
    op.add_column(
        "services",
        sa.Column("related_published", postgresql.JSONB(none_as_null=True, astext_type=sa.Text()), nullable=True),
    )
    op.add_column("services", sa.Column("related_published_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("services", sa.Column("related_version", sa.Integer(), server_default="1", nullable=False))
    db = op.get_bind()
    snapshots(db)
    permissions(db)
    related_work(db)
    op.drop_column("services", "related")
    # ### end Alembic commands ###


def downgrade() -> None:
    # ### commands auto generated by Alembic - please adjust! ###
    op.add_column(
        "services", sa.Column("related", postgresql.JSONB(astext_type=sa.Text()), server_default="[]", nullable=False)
    )
    op.alter_column("services", "related", server_default=None)
    db = op.get_bind()
    db.execute(
        sa.text(
            "UPDATE services s SET related = COALESCE((SELECT jsonb_agg(r.title ORDER BY r.position) "
            "FROM service_related_work r WHERE r.service_id = s.id), '[]'::jsonb), "
            "published = published || jsonb_build_object('related', "
            "COALESCE((SELECT jsonb_agg(e->'title') FROM jsonb_array_elements(related_published) e), '[]'::jsonb))"
        )
    )
    db.execute(sa.text("DELETE FROM permissions WHERE code IN ('forms.edit', 'forms.publish')"))
    op.drop_column("services", "related_version")
    op.drop_column("services", "related_published_at")
    op.drop_column("services", "related_published")
    op.drop_constraint(op.f("fk_form_submissions_form_id_form_definitions"), "form_submissions", type_="foreignkey")
    op.drop_index(op.f("ix_form_submissions_form_id"), table_name="form_submissions")
    op.alter_column(
        "form_submissions",
        "kind",
        existing_type=sa.String(length=40),
        type_=sa.VARCHAR(length=20),
        existing_nullable=False,
    )
    op.drop_column("form_submissions", "form_snapshot")
    op.drop_column("form_submissions", "form_version")
    op.drop_column("form_submissions", "form_id")
    op.drop_index(op.f("ix_service_related_work_service_id"), table_name="service_related_work")
    op.drop_index(op.f("ix_service_related_work_project_id"), table_name="service_related_work")
    op.drop_index(op.f("ix_service_related_work_image_id"), table_name="service_related_work")
    op.drop_table("service_related_work")
    op.drop_table("form_revisions")
    op.drop_index(op.f("ix_form_fields_form_id"), table_name="form_fields")
    op.drop_table("form_fields")
    op.drop_index(op.f("ix_form_definitions_status"), table_name="form_definitions")
    op.drop_index(op.f("ix_form_definitions_published_at"), table_name="form_definitions")
    op.drop_index(op.f("ix_form_definitions_created_by_id"), table_name="form_definitions")
    op.drop_table("form_definitions")
    # ### end Alembic commands ###
