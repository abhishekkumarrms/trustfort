"""Editable sections of every page, and the site-wide settings."""

from dataclasses import dataclass

from ..core.config import get_settings
from .fields import Field, group

F = Field

PRESETS = (
    ("original", "TrustFort Original"),
    ("cinematic", "Cinematic"),
    ("warm-film", "Warm Film"),
    ("cool-editorial", "Cool Editorial"),
    ("deep-contrast", "Deep Contrast"),
    ("soft-desaturated", "Soft Desaturated"),
    ("monochrome", "Monochrome"),
)
TRANSITIONS = (
    ("fade", "Fade"),
    ("crossfade", "Crossfade"),
    ("slide-left", "Slide left"),
    ("slide-right", "Slide right"),
)


@dataclass(frozen=True)
class Section:
    key: str
    name: str
    fields: tuple[Field, ...]
    help: str = ""
    editor: str = ""  # a purpose-built editor in the admin panel; blank uses the standard form
    movable: bool = False
    hideable: bool = True


def heading(name="heading", label="Heading", lines=2, **kw) -> Field:
    return F(
        name, label, "lines", required=True, max=160, help="Start a new line where the heading should break.", **kw
    )


def two_tone() -> tuple[Field, ...]:
    return (
        F("title", "Heading", required=True, max=120, half=True),
        F("title_muted", "Heading, grey part", max=160, half=True),
    )


TITLE_TEXT = (
    F("name", "Title", required=True, max=80),
    F("text", "Text", "textarea", required=True, max=240),
)

SEO = Section(
    "seo",
    "Search and sharing",
    (
        F("title", "Page title", max=70, help="Shown in search results and browser tabs."),
        F("description", "Description", "textarea", max=180),
        F("og_image", "Sharing image", "image", help="1200 by 630 pixels works best."),
        F("noindex", "Hide from search engines", "bool"),
    ),
    hideable=False,
)

INTRO = Section(
    "intro", "Introduction", (heading(), F("text", "Text", "textarea", required=True, max=400)), hideable=False
)


def _home() -> tuple[Section, ...]:
    return (
        Section(
            "hero",
            "Hero video",
            (
                *group(
                    "Text",
                    heading(),
                    F("subheading", "Subheading", "textarea", max=300),
                    F("cta_label", "Button label", required=True, max=40, half=True),
                    F("cta_link", "Button link", "link", required=True, max=300, half=True),
                    F("link_label", "Second link label", max=40, half=True),
                    F("link_url", "Second link", "link", max=300, half=True),
                ),
                *group(
                    "Media",
                    F("video", "Desktop video", "video"),
                    F("poster", "Desktop fallback image", "image", required=True),
                    F("mobile_video", "Mobile video", "video"),
                    F("mobile_poster", "Mobile fallback image", "image"),
                    F("position_x", "Horizontal position", "number", min=0, max=100, default=50),
                    F("position_y", "Vertical position", "number", min=0, max=100, default=50),
                ),
                *group(
                    "Look",
                    F("playback_rate", "Playback speed", "number", min=0.25, max=2, step=0.05, default=1),
                    F("preset", "Visual preset", "select", options=PRESETS, default="original"),
                    F("brightness", "Brightness", "number", min=50, max=150, default=100),
                    F("contrast", "Contrast", "number", min=50, max=150, default=100),
                    F("saturation", "Saturation", "number", min=0, max=200, default=100),
                    F("temperature", "Temperature", "number", min=-100, max=100, default=0),
                    F("exposure", "Exposure", "number", min=-1, max=1, step=0.05, default=0),
                    F("overlay", "Overlay opacity", "number", min=0, max=130, default=100),
                ),
            ),
            editor="hero",
        ),
        Section(
            "about",
            "About",
            (
                F("eyebrow", "Label", max=40),
                heading(),
                F("text", "Text", "textarea", required=True, max=500),
                F("link_label", "Link label", max=40, half=True),
                F("link_url", "Link", "link", max=300, half=True),
                F(
                    "show_figures",
                    "Show key figures",
                    "bool",
                    default=True,
                    help="Edit the figures in General settings.",
                ),
            ),
            movable=True,
        ),
        Section(
            "client-logos",
            "Client logos",
            (
                F("heading", "Heading", required=True, max=80, default="Our Clients"),
                F("show_heading", "Show the heading", "bool"),
                F("direction", "Direction", "select", options=(("left", "Left"), ("right", "Right")), default="left"),
                F("speed", "Speed", "number", min=10, max=300, default=70, help="Pixels per second."),
                F("gap", "Gap between logos", "number", min=16, max=200, default=72),
                F("logo_height", "Logo height", "number", min=16, max=96, default=36),
                F("show_desktop", "Show on desktop", "bool", default=True),
                F("show_mobile", "Show on mobile", "bool", default=True),
                F("pause_on_hover", "Pause on hover", "bool"),
                F("infinite", "Continuous scrolling", "bool", default=True),
                F(
                    "logos",
                    "Logos",
                    "list",
                    max=80,
                    fields=(
                        F("client", "Client", "ref", required=True, resource="clients"),
                        F("enabled", "Shown", "bool", default=True),
                    ),
                ),
            ),
            editor="client-logos",
            movable=True,
        ),
        Section(
            "photo-carousel",
            "Photo carousel",
            (
                heading(),
                F("text", "Text", "textarea", max=400),
                F(
                    "images",
                    "Photographs",
                    "list",
                    max=get_settings().carousel_max_images,
                    fields=(
                        F("image", "Photograph", "image", required=True),
                        F("alt", "Alternative text", required=True, max=300),
                    ),
                ),
                F("start_index", "Starting photograph", "number", min=0, max=50, default=0),
                F("duration_ms", "Time per photograph", "number", min=1500, max=20000, default=3500),
                F("transition", "Transition", "select", options=TRANSITIONS, default="crossfade"),
                F("transition_ms", "Transition speed", "number", min=200, max=2500, default=900),
                F("autoplay", "Play automatically", "bool", default=True),
                F("manual", "Show controls", "bool", default=True),
            ),
            editor="photo-carousel",
            movable=True,
        ),
        Section(
            "featured-works",
            "Featured works",
            (
                F("heading", "Heading", required=True, max=60),
                F("tagline", "Tagline", "lines", max=120),
                F("link_label", "Link label", max=60),
            ),
            help="Shows up to five published projects marked as featured.",
            movable=True,
        ),
        Section(
            "services",
            "What we do",
            (F("heading", "Heading", required=True, max=60), F("tagline", "Tagline", "lines", max=120)),
            help="Shows every published service.",
            movable=True,
        ),
        Section(
            "infrastructure",
            "Infrastructure",
            (
                F("heading", "Heading", required=True, max=80),
                F("tagline", "Tagline", "lines", max=120),
                F("text", "Text", "textarea", max=400),
                F("image", "Background image", "image", required=True),
                F("highlights", "Highlights", "strings", max=6, item_label="highlight"),
                F("cta_label", "Button label", max=40, half=True),
                F("cta_link", "Button link", "link", max=300, half=True),
                F("delivery_title", "Second heading", required=True, max=60),
                F("delivery_text", "Second text", "textarea", max=400),
            ),
            help="The capability cards come from the Infrastructure page.",
            movable=True,
        ),
        Section(
            "partner",
            "One partner",
            (
                F("heading", "Heading", required=True, max=80),
                F("tagline", "Tagline", "lines", max=120),
                F("text", "Text", "textarea", max=400),
            ),
            help="Also shown at the end of the About page.",
        ),
        SEO,
    )


def _about() -> tuple[Section, ...]:
    return (
        Section(
            "opening", "Opening", (heading(), F("text", "Text", "textarea", required=True, max=400)), hideable=False
        ),
        Section(
            "photos",
            "Photo row",
            (
                F(
                    "cards",
                    "Photographs",
                    "list",
                    min=3,
                    max=5,
                    item_label="photograph",
                    fields=(F("image", "Photograph", "image", required=True), F("caption", "Caption", max=60)),
                ),
            ),
        ),
        Section(
            "story",
            "Story",
            (
                F("since_label", "Label above the year", max=20, half=True),
                F("year", "Year", max=10, required=True, half=True),
                heading(),
                F("text", "Text", "textarea", required=True, max=3000, help="Leave a blank line between paragraphs."),
                F("mission", "Mission", "textarea", max=240),
                F("vision", "Vision", "textarea", max=240),
            ),
        ),
        Section(
            "highlights",
            "Highlights",
            (
                F("heading", "Heading", "textarea", required=True, max=160),
                F("text", "Text", "textarea", max=240),
                F("photo", "Photograph", "image", required=True),
                F("statement_title", "Statement heading", "lines", required=True, max=80),
                F("statement_text", "Statement text", "textarea", max=300),
                F("project", "Project card", "ref", resource="projects"),
                F("project_image", "Project card image", "image"),
                F("rating", "Rating out of 5", max=4, half=True, help="Leave empty to hide the rating."),
                F("customers", "Customer figure", max=10, half=True),
                F("customers_label", "Customer figure label", max=40),
                F("reach_text", "Reach text", "textarea", max=300),
                F("quote_photo", "Testimonial background", "image"),
            ),
            help="The quote comes from the featured testimonial.",
        ),
        SEO,
    )


def _infrastructure() -> tuple[Section, ...]:
    return (
        Section(
            "hero",
            "Hero",
            (
                F("eyebrow", "Label", max=80),
                heading(),
                F("text", "Text", "textarea", required=True, max=400),
                F("proof", "Closing line", max=120),
            ),
            hideable=False,
        ),
        Section("stages", "Moving band", (F("items", "Stages", "strings", min=4, max=16, item_label="stage"),)),
        Section(
            "stations",
            "Production line",
            (*two_tone(), F("items", "Stations", "list", max=12, item_label="station", fields=TITLE_TEXT)),
        ),
        Section(
            "capabilities",
            "Capabilities",
            (
                *two_tone(),
                F("text", "Text", "textarea", max=400),
                F(
                    "items",
                    "Capabilities",
                    "list",
                    max=12,
                    item_label="capability",
                    fields=(*TITLE_TEXT, F("note", "Note", max=120)),
                ),
            ),
            help="Also shown in the homepage infrastructure section.",
        ),
        Section(
            "handoffs",
            "Hand-offs",
            (
                *two_tone(),
                F("text", "Text", "textarea", max=600),
                F("labels", "Teams", "strings", max=10, item_label="team"),
                F("result", "Final label", max=40),
            ),
        ),
        Section(
            "run-sheet",
            "Run of show",
            (*two_tone(), F("items", "Steps", "list", max=10, item_label="step", fields=TITLE_TEXT)),
        ),
        Section(
            "proof",
            "Proof",
            (
                *two_tone(),
                F("image", "Photograph", "image"),
                F("caption", "Caption", max=160),
                F(
                    "items",
                    "Projects",
                    "list",
                    max=6,
                    item_label="project",
                    fields=(
                        F("title", "Title", required=True, max=80),
                        F("meta", "Place and date", max=80),
                        F("count", "Figure", max=12),
                        F("detail", "Detail", max=120),
                    ),
                ),
                F("also", "More projects", max=240),
                F("link_label", "Link label", max=40),
            ),
        ),
        Section(
            "cta",
            "Closing call to action",
            (F("title", "Heading", required=True, max=60), F("whatsapp_label", "WhatsApp button label", max=60)),
        ),
        SEO,
    )


@dataclass(frozen=True)
class PageSpec:
    slug: str
    name: str
    path: str
    sections: tuple[Section, ...]


PAGES: dict[str, PageSpec] = {
    p.slug: p
    for p in (
        PageSpec("home", "Homepage", "/", _home()),
        PageSpec("about", "About", "/about", _about()),
        PageSpec("services", "Services", "/services", (INTRO, SEO)),
        PageSpec(
            "works",
            "Works",
            "/works",
            (INTRO, Section("feature", "Feature image", (F("image", "Image", "image", required=True),)), SEO),
        ),
        PageSpec("infrastructure", "Infrastructure", "/infrastructure", _infrastructure()),
        PageSpec(
            "clients",
            "Clients",
            "/clients",
            (
                INTRO,
                Section(
                    "industries",
                    "Industries",
                    (F("items", "Tabs", "strings", min=1, max=8, item_label="industry"),),
                    help="Clients appear under the tab that matches their industry.",
                    hideable=False,
                ),
                SEO,
            ),
        ),
        PageSpec(
            "contact",
            "Contact",
            "/contact",
            (
                INTRO,
                Section(
                    "guided",
                    "Guided Contact",
                    (
                        F(
                            "question",
                            "First question",
                            required=True,
                            max=80,
                            default="What brings you to TrustFort?",
                            help="Visitors answer it by picking one of the published forms.",
                        ),
                        F("hint", "Text below it", max=160, default="Pick one. We ask one question at a time."),
                    ),
                    hideable=False,
                ),
                SEO,
            ),
        ),
        PageSpec("articles", "Articles", "/articles", (INTRO, SEO)),
    )
}


# ---------- Site-wide settings ----------
SETTINGS: dict[str, Section] = {
    s.key: s
    for s in (
        Section(
            "general",
            "General",
            (
                F("site_name", "Website name", required=True, max=60),
                F("email", "Contact email", "email", required=True, max=200, half=True),
                F("phone", "Phone number", required=True, max=30, half=True),
                F("whatsapp", "WhatsApp number", max=30, half=True),
                F("hours", "Office hours", max=80, half=True),
                F(
                    "addresses",
                    "Addresses",
                    "list",
                    max=6,
                    item_label="address",
                    help="The first address is shown on the Contact page.",
                    fields=(
                        F("label", "Name", required=True, max=60),
                        F("lines", "Address", "lines", required=True, max=240),
                        F("in_footer", "Show in the footer", "bool", default=True),
                    ),
                ),
                F(
                    "figures",
                    "Key figures",
                    "list",
                    max=4,
                    item_label="figure",
                    fields=(
                        F("value", "Number", "number", required=True, min=0, max=100000),
                        F("label", "Label", required=True, max=40),
                    ),
                ),
            ),
        ),
        Section(
            "branding",
            "Branding",
            (
                F("logo", "Header logo", "image", help="White artwork on a transparent background."),
                F("footer_logo", "Footer logo", "image", help="Dark artwork on a transparent background."),
                F("favicon", "Browser icon", "image", help="Square, at least 256 pixels."),
            ),
            help="Leave a field empty to keep the built-in TrustFort artwork.",
        ),
        Section(
            "footer",
            "Footer",
            (F("text", "About text", "textarea", max=300), F("copyright", "Copyright line", max=120)),
        ),
        Section(
            "social",
            "Social links",
            (
                F(
                    "links",
                    "Links",
                    "list",
                    max=8,
                    item_label="link",
                    fields=(
                        F("label", "Name", required=True, max=40),
                        F("url", "Web address", "url", required=True, max=300),
                    ),
                ),
            ),
        ),
        Section(
            "cta",
            "Call to action",
            (
                F("heading", "Heading", required=True, max=60),
                F("button_label", "Button label", required=True, max=40, half=True),
                F("button_link", "Button link", "link", required=True, max=300, half=True),
                F("photo", "Photograph", "image", required=True),
                F("closing_title", "Closing heading", "lines", max=100),
                F("closing_text", "Closing text", "textarea", max=300),
                F("menu_title", "Menu heading", max=60),
                F("menu_text", "Menu text", "textarea", max=240),
            ),
        ),
        Section(
            "seo",
            "SEO",
            (
                F("title", "Default page title", required=True, max=70),
                F("description", "Default description", "textarea", required=True, max=180),
                F("og_image", "Default sharing image", "image"),
                F(
                    "canonical_url",
                    "Main web address",
                    "url",
                    required=True,
                    max=200,
                    help="For example https://trustfort.in",
                ),
                F("allow_indexing", "Allow search engines", "bool", default=True),
            ),
        ),
        Section(
            "legal",
            "Policies",
            (
                F("privacy", "Privacy policy", "richtext"),
                F("terms", "Terms and conditions", "richtext"),
            ),
            help="A policy appears on the website and in the footer once it has text.",
        ),
    )
}
