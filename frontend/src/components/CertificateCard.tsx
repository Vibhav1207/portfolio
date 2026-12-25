import { LuAward } from "react-icons/lu";
import type { Certificate } from "../types/api";

interface CertificateCardProps {
    certificate: Certificate;
}

export default function CertificateCard({
    certificate
}: CertificateCardProps) {

    const issueDate = new Date(
        certificate.issueDate
    ).toLocaleDateString("en-IN", {
        month: "short",
        year: "numeric",
        timeZone: "UTC"
    });

    return (

        <article className="certificate-card">

            <div className="certificate-image">

                {certificate.imageUrl ? (

                    <img
                        src={certificate.imageUrl}
                        alt={certificate.title}
                        loading="lazy"
                    />

                ) : (

                    <LuAward size={65} aria-hidden="true" />

                )}

            </div>

            <div className="certificate-content">

                <h3>{certificate.title}</h3>

                <p>{certificate.issuer}</p>

                <span className="certificate-date">
                    {issueDate}
                </span>

                {certificate.description && (
                    <p>{certificate.description}</p>
                )}

                {certificate.credentialUrl && (

                    <a
                        href={certificate.credentialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="project-button project-button--primary"
                    >
                        Verify Credential ↗
                    </a>

                )}

            </div>

        </article>

    );
}