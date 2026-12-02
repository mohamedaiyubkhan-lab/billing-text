
import React from "react";
import {
    LayoutDashboard,
    Stethoscope,
    TestTube,
    Scan,
    Pill,
    Wallet,
    Clock,
    Receipt,
    ChartColumn,
    LogOut
} from "lucide-react";

const menuItems = [
    { name: "Billing Dashboard", icon: LayoutDashboard },
    { name: "OPD Billing", icon: Stethoscope },
    { name: "Laboratory Billing", icon: TestTube },
    { name: "Radiology Billing", icon: Scan },
    { name: "Pharmacy Billing", icon: Pill },
    { name: "Payment Collection", icon: Wallet },
    { name: "Pending Bills", icon: Clock },
    { name: "Invoice / Receipt", icon: Receipt },
    { name: "Billing Reports", icon: ChartColumn }
];

export default function Sidebar({ activePage, setActivePage }) {

    const handleLogout = () => {
        const confirmLogout = window.confirm(
            "Are you sure you want to logout?"
        );

        if (confirmLogout) {
            // Clear billing login session
            localStorage.removeItem("billingUser");
            localStorage.removeItem("billingAuth");
            sessionStorage.clear();

            // Redirect to login page
            window.location.href = "/login";
        }
    };

    return (
        <aside className="sidebar">

            {/* BRAND */}
            <div className="sidebar-brand">
                <div className="brand-icon">H</div>

                <div>
                    <h2>Hospital</h2>
                    <span>Billing System</span>
                </div>
            </div>

            {/* MENU HEADING */}
            <p className="menu-heading">BILLING MENU</p>

            {/* NAVIGATION */}
            <nav className="sidebar-navigation">
                {menuItems.map((item) => {
                    const Icon = item.icon;

                    return (
                        <button
                            key={item.name}
                            type="button"
                            className={`sidebar-link ${activePage === item.name ? "active" : ""
                                }`}
                            onClick={() => setActivePage(item.name)}
                        >
                            <Icon size={19} />
                            <span>{item.name}</span>
                        </button>
                    );
                })}
            </nav>

            {/* LOGOUT */}
            <div className="sidebar-logout">
                <button
                    type="button"
                    className="logout-button"
                    onClick={handleLogout}
                >
                    <LogOut size={19} />
                    <span>Logout</span>
                </button>
            </div>

        </aside>
    );
}
