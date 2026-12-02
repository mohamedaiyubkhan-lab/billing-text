import React from "react";
import { Home, ArrowLeft, AlertCircle } from "lucide-react";

function NotFound({ onNavigate }) {
    const goHome = () => {
        if (onNavigate) {
            onNavigate("Dashboard");
        } else {
            window.location.href = "/";
        }
    };

    return (
        <div className="not-found-container">
            <div className="not-found-card">
                <div className="not-found-icon">
                    <AlertCircle size={55} />
                </div>

                <h1>404</h1>
                <h2>Page Not Found</h2>

                <p>
                    Sorry, the page you are looking for does not exist
                    or may have been moved.
                </p>

                <div className="not-found-actions">
                    <button className="back-button" onClick={() => window.history.back()}>
                        <ArrowLeft size={18} />
                        Go Back
                    </button>

                    <button className="home-button" onClick={goHome}>
                        <Home size={18} />
                        Back to Dashboard
                    </button>
                </div>
            </div>
        </div>
    );
}

export default NotFound;