
import React, { useState } from "react";

import Sidebar from "./components/Sidebar";
import Header from "./components/Header";

import BillingDashboard from "./pages/Billing/BillingDashboard";
import OPDBilling from "./pages/Billing/OPDBilling";
import LaboratoryBilling from "./pages/Billing/LaboratoryBilling";
import RadiologyBilling from "./pages/Billing/RadiologyBilling";
import PharmacyBilling from "./pages/Billing/PharmacyBilling";
import PaymentCollection from "./pages/Billing/PaymentCollection";
import PendingBills from "./pages/Billing/PendingBills";
import InvoiceReceipt from "./pages/Billing/InvoiceReceipt";
import RefundManagement from "./pages/Billing/RefundManagement";
import BillingReports from "./pages/Billing/BillingReports";

import "./index.css";

export default function App() {
  const [activePage, setActivePage] = useState("Billing Dashboard");

  const renderPage = () => {
    switch (activePage) {
      case "Billing Dashboard":
        return <BillingDashboard onNavigate={setActivePage} />;

      case "OPD Billing":
        return <OPDBilling />;

      case "Laboratory Billing":
        return <LaboratoryBilling />;

      case "Radiology Billing":
        return <RadiologyBilling />;

      case "Pharmacy Billing":
        return <PharmacyBilling />;

      case "Payment Collection":
        return <PaymentCollection />;

      case "Pending Bills":
        return <PendingBills />;

      case "Invoice / Receipt":
        return <InvoiceReceipt />;

      case "Refund Management":
        return <RefundManagement />;

      case "Billing Reports":
        return <BillingReports />;

      default:
        return <BillingDashboard onNavigate={setActivePage} />;
    }
  };

  return (
    <div className="app-layout">
      <Sidebar
        activePage={activePage}
        setActivePage={setActivePage}
      />

      <main className="main-area">
        <Header />
        {renderPage()}
      </main>
    </div>
  );
}
