import "../styles/navigation.css";

export default function Footer() {
    const year = new Date().getFullYear();

    return (
        <footer className="site-footer">
            <div className="site-footer-container">
                <p>
                    © {year} Vibhav Patel.
                    All rights reserved.
                </p>
            </div>
        </footer>);
}
