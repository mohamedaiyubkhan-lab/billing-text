
import React from "react";

export default function StatCard({
    title,
    value,
    icon: Icon,
    color,
    subtitle
}) {
    return (
        <div className="stat-card">
            <div className={`stat-icon ${color}`}>
                {Icon && <Icon size={23} />}
            </div>

            <div>
                <p>{title}</p>
                <h3>{value}</h3>
                <span>{subtitle}</span>
            </div>
        </div>
    );
}
