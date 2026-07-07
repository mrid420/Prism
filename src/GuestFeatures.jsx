import feature1Artwork from "../assets/features/feature_1.png"

const GUEST_FEATURE_ROWS = [
  [
    {
      id: "split-notes",
      wide: true,
      lead: true,
      image: feature1Artwork,
      imageAlt: "Light passing through a prism and splitting into notes",
      lines: [
        "Provide any piece of text",
        "and prism splits it into notes",
      ],
    },
    {
      id: "semantic-search",
      text: "Chat with your notes, Prism's robust semantic search lets you search and ask possibly anything you are looking for",
    },
  ],
  [
    {
      id: "clustering",
      text: "Prism automatically scans your chats and notes and clusters them based on similar topics",
    },
    {
      id: "split-controls",
      text: "Prism parametrical controls lets user split notes based on quantity and factors",
    },
    {
      id: "export",
      text: "Prism lets you export your notes to platforms like notion, docs, obsidian and more...",
    },
  ],
]

export default function GuestFeatures() {
  return (
    <div className="guest-features-grid">
      {GUEST_FEATURE_ROWS.map((row, rowIndex) => (
        <div
          key={rowIndex}
          className={`guest-features-row${rowIndex === 0 ? " guest-features-row--top" : ""}`}
        >
          {row.map((feature) => (
            <article
              key={feature.id}
              className={`guest-features-card${feature.wide ? " guest-features-card--wide" : ""}${feature.image ? " guest-features-card--has-art" : ""}`}
            >
              {feature.image ? (
                <img
                  className="guest-features-card__art"
                  src={feature.image}
                  alt={feature.imageAlt ?? ""}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                />
              ) : null}
              <p
                className={`guest-features-card__text${feature.lead ? " guest-features-card__text--lead" : ""}`}
              >
                {feature.lines
                  ? feature.lines.map((line, lineIndex) => (
                      <span key={lineIndex}>
                        {lineIndex > 0 ? <br /> : null}
                        {line}
                      </span>
                    ))
                  : feature.text}
              </p>
            </article>
          ))}
        </div>
      ))}
    </div>
  )
}
