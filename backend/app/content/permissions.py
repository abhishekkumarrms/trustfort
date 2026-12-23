PERMISSIONS: tuple[tuple[str, str, str], ...] = (
    ("pages.edit", "Edit pages and homepage sections", "Website"),
    ("pages.publish", "Publish pages and homepage sections", "Website"),
    ("catalog.edit", "Edit projects, services, clients and testimonials", "Website"),
    ("catalog.publish", "Publish projects, services, clients and testimonials", "Website"),
    ("articles.write", "Write and edit own articles", "Content"),
    ("articles.edit", "Edit every article", "Content"),
    ("articles.publish", "Publish articles", "Content"),
    ("taxonomy.edit", "Manage categories, tags and authors", "Content"),
    ("media.upload", "Use and upload media", "Media"),
    ("media.manage", "Replace and delete media", "Media"),
    ("enquiries.manage", "Read and manage enquiries", "Enquiries"),
    ("forms.edit", "Build and edit contact forms", "Enquiries"),
    ("forms.publish", "Publish contact forms", "Enquiries"),
    ("settings.manage", "Change website settings and navigation", "Settings"),
    ("users.manage", "Manage users", "Administration"),
    ("logs.view", "View activity logs", "Administration"),
)

_ALL = [code for code, _, _ in PERMISSIONS]
_CONTENT = ["articles.write", "articles.edit", "articles.publish", "taxonomy.edit", "media.upload", "media.manage"]
_SITE = ["pages.edit", "pages.publish", "catalog.edit", "catalog.publish"]

# Super Admin has every permission in code, so it can never be locked out.
ROLES: dict[str, tuple[str, list[str]]] = {
    "super_admin": ("Super Admin", _ALL),
    "administrator": ("Administrator", _ALL),
    "editor": ("Editor", _CONTENT + _SITE),
    "author": ("Author", ["articles.write", "media.upload"]),
    "marketing": ("Marketing", _CONTENT + ["pages.edit", "pages.publish", "catalog.edit"]),
    "enquiry_manager": ("Enquiry Manager", ["enquiries.manage"]),
}
