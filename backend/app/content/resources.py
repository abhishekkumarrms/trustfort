"""Content types with their own records: articles, projects, services, clients and so on."""

from dataclasses import dataclass, field

from ..models import Article, Author, Category, Client, Project, Service, Tag, Testimonial
from .fields import Field, group

F = Field


@dataclass(frozen=True)
class Resource:
    key: str
    model: type
    singular: str
    plural: str
    area: str  # permission area: "<area>.edit" and "<area>.publish"
    fields: tuple[Field, ...]
    title: str = "name"
    search: tuple[str, ...] = ("name",)
    publishable: bool = False
    sortable: bool = False
    filters: tuple[str, ...] = ()
    columns: tuple[str, ...] = field(default=())


# field kinds stored as "<name>_id" foreign keys
FK_KINDS = ("image", "video", "document", "ref")

RESOURCES: dict[str, Resource] = {
    r.key: r
    for r in (
        Resource(
            "articles",
            Article,
            "Article",
            "Articles",
            "articles",
            (
                F("title", "Title", required=True, max=200),
                F("subtitle", "Subtitle", max=300),
                F("body", "Text", "richtext", required=True),
                *group(
                    "Details",
                    F("slug", "Web address", "slug", max=120),
                    F("cover", "Cover image", "image", required=True),
                    F("excerpt", "Summary", "textarea", max=400),
                    F("category", "Category", "ref", resource="categories"),
                    F("tags", "Tags", "refs", resource="tags", max=12),
                    F("author", "Author", "ref", resource="authors"),
                    F("is_featured", "Featured", "bool"),
                ),
                *group(
                    "Search and sharing",
                    F("seo_title", "Page title", max=70),
                    F("seo_description", "Description", "textarea", max=180),
                    F("og_image", "Sharing image", "image"),
                ),
            ),
            title="title",
            search=("title", "subtitle"),
            publishable=True,
            filters=("category", "author"),
        ),
        Resource(
            "projects",
            Project,
            "Project",
            "Projects",
            "catalog",
            (
                F(
                    "title",
                    "Title",
                    "lines",
                    required=True,
                    max=200,
                    help="Start a new line where the title should break.",
                ),
                F("summary", "Summary", "textarea", required=True, max=400),
                F(
                    "story",
                    "Description",
                    "textarea",
                    required=True,
                    max=4000,
                    help="Leave a blank line between paragraphs.",
                ),
                F("eyebrow", "Line above the title", max=120, help="For example VARANASI . 24 JUNE 2025"),
                F("card_text", "Homepage card text", max=200),
                F(
                    "gallery",
                    "Photographs and videos",
                    "list",
                    max=24,
                    item_label="item",
                    fields=(
                        F("media", "File", "media", required=True),
                        F("alt", "Alternative text", max=300),
                    ),
                ),
                *group(
                    "Details",
                    F("slug", "Web address", "slug", max=120),
                    F("client_name", "Client", max=160),
                    F("category", "Category", required=True, max=120),
                    F("industry", "Industry", max=120),
                    F("location", "Location", max=160),
                    F("event_date", "Event date", "date"),
                    F("services", "Services delivered", "refs", resource="services", max=12),
                    F("is_featured", "Show on the homepage", "bool"),
                ),
                *group(
                    "Images",
                    F("cover", "Cover image", "image", required=True),
                    F("cover_crop", "Cover position", "crop"),
                    F("hero", "Main image", "image", required=True),
                    F("hero_crop", "Main image position", "crop"),
                ),
            ),
            title="title",
            search=("title", "client_name", "location"),
            publishable=True,
            sortable=True,
        ),
        Resource(
            "services",
            Service,
            "Service",
            "Services",
            "catalog",
            (
                F("name", "Name", required=True, max=120),
                F("headline", "Headline", "lines", required=True, max=200),
                F("description", "Description", "textarea", required=True, max=600),
                F("features", "Features", "strings", max=12, item_label="feature"),
                *group(
                    "Images",
                    F("image", "Services page image", "image", required=True),
                    F("image_crop", "Image position", "crop"),
                    F("home_image", "Homepage image", "image", required=True),
                    F("icon", "Icon", "image"),
                ),
                *group("Details", F("slug", "Reference", "slug", max=120)),
            ),
            publishable=True,
            sortable=True,
        ),
        Resource(
            "clients",
            Client,
            "Client",
            "Clients",
            "catalog",
            (
                F("name", "Company name", required=True, max=160),
                F("logo", "Logo", "image", required=True),
                F("logo_alt", "Alternative text", max=300),
                F("website", "Website", "url", max=500),
                F("industry", "Industry", max=120, help="Must match a tab on the Clients page."),
                F("logo_width", "Logo width", "number", min=10, max=400, half=True),
                F("logo_height", "Logo height", "number", min=10, max=200, half=True),
                F("is_approved", "We have permission to show this logo", "bool"),
            ),
            publishable=True,
            sortable=True,
        ),
        Resource(
            "testimonials",
            Testimonial,
            "Testimonial",
            "Testimonials",
            "catalog",
            (
                F("quote", "Testimonial", "textarea", required=True, max=600),
                F("name", "Client name", required=True, max=120),
                F("designation", "Designation", max=120, half=True),
                F("company", "Company", max=160, half=True),
                F("photo", "Photograph", "image"),
                F("is_approved", "The client approved this text", "bool"),
                F("is_featured", "Featured", "bool"),
            ),
            search=("name", "company", "quote"),
            publishable=True,
            sortable=True,
        ),
        Resource(
            "categories",
            Category,
            "Category",
            "Categories",
            "taxonomy",
            (
                F("name", "Name", required=True, max=80),
                F("slug", "Web address", "slug", max=120),
                F("description", "Description", "textarea", max=300),
            ),
        ),
        Resource(
            "tags",
            Tag,
            "Tag",
            "Tags",
            "taxonomy",
            (F("name", "Name", required=True, max=60), F("slug", "Web address", "slug", max=120)),
        ),
        Resource(
            "authors",
            Author,
            "Author",
            "Authors",
            "taxonomy",
            (
                F("name", "Name", required=True, max=120),
                F("role", "Role", max=120),
                F("bio", "Biography", "textarea", max=600),
                F("photo", "Photograph", "image"),
            ),
        ),
    )
}
