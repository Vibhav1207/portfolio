const DEFAULT_DESCRIPTION =
    "Vibhav Patel — Web Developer and Computer Science undergraduate building modern, responsive web applications and scalable digital experiences. Explore my projects, skills and achievements.";

function setMetaTag(name: string, content: string) {
    let tag = document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
    if (!tag) {
        tag = document.createElement("meta");
        tag.setAttribute("name", name);
        document.head.appendChild(tag);
    }
    tag.setAttribute("content", content);
}

// Note: robots metadata controls search indexing only, not authentication or access control.
export function setPageSeo({ title, description = DEFAULT_DESCRIPTION, robots = "index, follow" }: { title: string; description?: string; robots?: string }) {
    document.title = title;
    setMetaTag("description", description);
    setMetaTag("robots", robots);
}
