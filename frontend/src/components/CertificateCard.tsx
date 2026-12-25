import { useEffect, useState } from "react";
import { LuAward, LuX } from "react-icons/lu";
import type { Certificate } from "../types/api";
import { formatCertificateDate } from "../utils/certificate-date";

interface CertificateCardProps {
    certificate: Certificate;
}

export default function CertificateCard({ certificate }: CertificateCardProps) {
    const [previewOpen, setPreviewOpen] = useState(false);
    const issueDate = formatCertificateDate(certificate.issueDate, certificate.issueDatePrecision);

    useEffect(() => {
        if (!previewOpen) return;

        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") setPreviewOpen(false);
        };

        window.addEventListener("keydown", onKeyDown);
        return () => {
            window.removeEventListener("keydown", onKeyDown);
            document.body.style.overflow = prevOverflow;
        };
    }, [previewOpen]);

    return (
        <>
            <article className="certificate-card">
                {certificate.imageUrl ? (
                    <button type="button" className="certificate-image certificate-image--interactive" aria-label={`Preview ${certificate.title}`} onClick={() => setPreviewOpen(true)}>
                        <img src={certificate.imageUrl} alt={certificate.title} loading="lazy" />
                    </button>
                ) : (
                    <div className="certificate-image"><LuAward size={56} aria-hidden="true" /></div>)}

                <div className="certificate-content">
                    <h3>{certificate.title}</h3>
                    <p>{certificate.issuer}</p>
                    <span className="certificate-date">{issueDate}</span>
                    {certificate.description && (<p>{certificate.description}</p>)}
                    {certificate.credentialUrl && (
                        <a href={certificate.credentialUrl} target="_blank" rel="noopener noreferrer" className="project-button project-button--primary">
                            Verify Credential ↗
                        </a>)}
                </div>
            </article>

            {previewOpen && certificate.imageUrl && (
                <div className="certificate-modal" role="dialog" aria-modal="true" aria-label={`${certificate.title} preview`} onClick={() => setPreviewOpen(false)}>
                    <div className="certificate-modal-content" onClick={(event) => event.stopPropagation()}>
                        <button type="button" className="certificate-modal-close" aria-label="Close preview" onClick={() => setPreviewOpen(false)}>
                            <LuX aria-hidden="true" />
                        </button>
                        <img src={certificate.imageUrl} alt={certificate.title} />
                        <div className="certificate-modal-caption">
                            <strong>{certificate.title}</strong>
                            <span>{certificate.issuer} · {issueDate}</span>
                        </div>
                    </div>
                </div>)}
        </>);
}
