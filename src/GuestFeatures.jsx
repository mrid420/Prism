import feature1Artwork from "../assets/features/1.png"
import feature2Artwork from "../assets/features/2.png"
import feature3Artwork from "../assets/features/3.png"
import feature4Artwork from "../assets/features/4.png"
import feature5Artwork from "../assets/features/5.png"

const GUEST_FEATURE_ROWS = [
  [
    {
      id: "split-notes",
      wide: true,
      lead: true,
      image: feature1Artwork,
      imageAlt: "Light passing through a prism and splitting into notes",
      lines: [
        "Split AI Chats",
        "To Notes",
      ],
    },
    {
      id: "semantic-search",
      lead: true,
      image: feature2Artwork,
      imageAlt: "Abstract prism geometry representing semantic search",
      text: "Ask Your Notes",
    },
  ],
  [
    {
      id: "clustering",
      lead: true,
      image: feature3Artwork,
      imageAlt: "Abstract prism geometry representing note clustering",
      text: "Auto Clusters",
    },
    {
      id: "split-controls",
      lead: true,
      image: feature4Artwork,
      imageAlt: "Abstract prism geometry representing split controls",
      text: "Intuitive Controls",
    },
    {
      id: "export",
      lead: true,
      image: feature5Artwork,
      imageAlt: "Abstract prism geometry representing connect and export",
      text: "Connect & Export",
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
