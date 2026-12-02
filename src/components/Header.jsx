
import React from "react";
import { Bell, UserCircle } from "lucide-react";

export default function Header() {
    return (
        <header className="main-header">
            <div>
                <h3>Billing Management</h3>
                <p>Hospital Management System</p>
            </div>

            <div className="header-actions">
                <button aria-label="Notifications">
                    <Bell size={20} />
                </button>

                <div className="header-user">
                    <UserCircle size={30} />
                    <div>
                        <strong>Admin</strong>
                        <small>Billing Administrator</small>
                    </div>
                </div>
            </div>
        </header>
    );
}
