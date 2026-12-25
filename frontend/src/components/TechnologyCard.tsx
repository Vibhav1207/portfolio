import type { Technology } from "../types/api";

import TechnologyIcon from "./TechnologyIcon";

interface TechnologyCardProps {
    technology: Technology;
}

export default function TechnologyCard({
    technology
}: TechnologyCardProps) {

    return (

        <article className="work-technology-card">

            <div className="work-technology-icon">

                <TechnologyIcon
                    technology={technology}
                    size={36}
                />

            </div>

            <div className="work-technology-content">

                <h3>{technology.name}</h3>

                {technology.description && (
                    <p>{technology.description}</p>
                )}

            </div>

        </article>

    );
}