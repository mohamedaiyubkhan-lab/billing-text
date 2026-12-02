
import React, { useEffect, useMemo, useState } from "react";
import {
    Search,
    Receipt,
    Wallet,
    Clock,
    CheckCircle,
    Eye,
    Printer,
    X,
} from "lucide-react";

import { getData, BILLING_KEY } from "../../utils/storage";
import { formatCurrency } from "../../utils/billingHelpers";
import "../../styles/InvoiceReceipt.css";

export default function InvoiceReceipt() {
    const [bills, setBills] = useState(() => {
        const data = getData(BILLING_KEY, []);
        return Array.isArray(data) ? data : [];
    });

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");
    const [selectedBillId, setSelectedBillId] = useState(null);

    // Refresh invoice data
    useEffect(() => {
        const refreshBills = () => {
            const data = getData(BILLING_KEY, []);
            setBills(Array.isArray(data) ? data : []);
        };

        window.addEventListener("hospital-data-updated", refreshBills);
        window.addEventListener("billing-data-updated", refreshBills);
        window.addEventListener("storage", refreshBills);
        window.addEventListener("focus", refreshBills);

        return () => {
            window.removeEventListener("hospital-data-updated", refreshBills);
            window.removeEventListener("billing-data-updated", refreshBills);
            window.removeEventListener("storage", refreshBills);
            window.removeEventListener("focus", refreshBills);
        };
    }, []);

    // Remove invalid records
    const validBills = useMemo(() => {
        return bills.filter(
            (bill) => bill && typeof bill === "object"
        );
    }, [bills]);

    // Amount calculations
    const getTotal = (bill) => {
        return Math.max(
            0,
            Number(bill.amount ?? bill.totalAmount ?? 0) || 0
        );
    };

    const getPaid = (bill) => {
        return Math.max(0, Number(bill.paidAmount ?? 0) || 0);
    };

    const getBalance = (bill) => {
        return Math.max(0, getTotal(bill) - getPaid(bill));
    };

    // Calculate invoice status from payment amounts
    const getStatus = (bill) => {
        const total = getTotal(bill);
        const paid = getPaid(bill);

        if (total > 0 && paid >= total) return "Paid";
        if (paid > 0) return "Partial";

        return "Pending";
    };

    // Summary calculations
    const totalAmount = validBills.reduce(
        (sum, bill) => sum + getTotal(bill),
        0
    );

    const totalCollected = validBills.reduce(
        (sum, bill) => sum + getPaid(bill),
        0
    );

    const totalOutstanding = validBills.reduce(
        (sum, bill) => sum + getBalance(bill),
        0
    );

    const paidCount = validBills.filter(
        (bill) => getStatus(bill) === "Paid"
    ).length;

    // Search and filter invoices
    const filteredBills = useMemo(() => {
        const query = search.trim().toLowerCase();

        return validBills.filter((bill) => {
            const matchesSearch =
                String(bill.billNumber || "").toLowerCase().includes(query) ||
                String(bill.patientName || "").toLowerCase().includes(query) ||
                String(bill.patientId || "").toLowerCase().includes(query) ||
                String(bill.department || "").toLowerCase().includes(query) ||
                String(bill.serviceName || "").toLowerCase().includes(query);

            const matchesStatus =
                statusFilter === "All" ||
                getStatus(bill) === statusFilter;

            return matchesSearch && matchesStatus;
        });
    }, [validBills, search, statusFilter]);

    // Use the latest bill data when a payment is updated
    const selectedBill = useMemo(() => {
        if (selectedBillId === null) return null;

        return (
            validBills.find((bill, index) => {
                const billId = String(
                    bill.id ?? bill.billNumber ?? index
                );

                return billId === String(selectedBillId);
            }) || null
        );
    }, [validBills, selectedBillId]);

    const openInvoice = (bill, index) => {
        const billId = bill.id ?? bill.billNumber ?? index;
        setSelectedBillId(billId);
    };

    const closeInvoice = () => {
        setSelectedBillId(null);
    };

    const printReceipt = () => {
        if (!selectedBill) return;
        window.print();
    };

    const getBillDate = (bill) => {
        return (
            bill.date ||
            bill.createdAt ||
            bill.invoiceDate ||
            "N/A"
        );
    };

    return (
        <div className="invoice-page">

            {/* Page heading */}
            <div className="invoice-page-heading">
                <div>
                    <h1>Invoice / Receipt</h1>
                    <p>
                        View, manage and print patient billing invoices and receipts.
                    </p>
                </div>

                <div className="invoice-heading-icon">
                    <Receipt size={23} />
                </div>
            </div>

            {/* Summary cards */}
            <div className="invoice-summary-grid">

                <div className="invoice-summary-card">
                    <div className="invoice-summary-icon blue">
                        <Receipt size={21} />
                    </div>
                    <div>
                        <span>Total Invoices</span>
                        <h2>{validBills.length}</h2>
                        <p>Invoices generated</p>
                    </div>
                </div>

                <div className="invoice-summary-card">
                    <div className="invoice-summary-icon green">
                        <Wallet size={21} />
                    </div>
                    <div>
                        <span>Total Collected</span>
                        <h2>{formatCurrency(totalCollected)}</h2>
                        <p>Payments received</p>
                    </div>
                </div>

                <div className="invoice-summary-card">
                    <div className="invoice-summary-icon orange">
                        <Clock size={21} />
                    </div>
                    <div>
                        <span>Outstanding Amount</span>
                        <h2>{formatCurrency(totalOutstanding)}</h2>
                        <p>Remaining balance</p>
                    </div>
                </div>

                <div className="invoice-summary-card">
                    <div className="invoice-summary-icon purple">
                        <CheckCircle size={21} />
                    </div>
                    <div>
                        <span>Paid Invoices</span>
                        <h2>{paidCount}</h2>
                        <p>Fully paid invoices</p>
                    </div>
                </div>

            </div>

            {/* Invoice list */}
            <div className="invoice-panel">

                <div className="invoice-panel-heading">
                    <div>
                        <h2>Invoice Management</h2>
                        <p>
                            Current invoices created in the Billing System.
                        </p>
                    </div>

                    <div className="invoice-tools">

                        <div className="invoice-search">
                            <Search size={17} />

                            <input
                                type="text"
                                placeholder="Search invoice or patient..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>

                        <select
                            className="invoice-filter"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                        >
                            <option value="All">All Status</option>
                            <option value="Paid">Paid</option>
                            <option value="Partial">Partial</option>
                            <option value="Pending">Pending</option>
                        </select>

                    </div>
                </div>

                <div className="invoice-table-wrap">
                    <table className="invoice-table">

                        <thead>
                            <tr>
                                <th>Invoice No.</th>
                                <th>Patient Details</th>
                                <th>Department</th>
                                <th>Service</th>
                                <th>Total Amount</th>
                                <th>Paid</th>
                                <th>Balance</th>
                                <th>Status</th>
                                <th>Date</th>
                                <th>Action</th>
                            </tr>
                        </thead>

                        <tbody>
                            {filteredBills.length > 0 ? (
                                filteredBills.map((bill, index) => {
                                    const status = getStatus(bill);
                                    const billId =
                                        bill.id ?? bill.billNumber ?? index;

                                    return (
                                        <tr key={billId}>

                                            <td>
                                                <strong>
                                                    {bill.billNumber || "N/A"}
                                                </strong>
                                            </td>

                                            <td>
                                                <div className="invoice-patient">
                                                    <strong>
                                                        {bill.patientName || "Unknown Patient"}
                                                    </strong>
                                                    <span>
                                                        {bill.patientId || "N/A"}
                                                    </span>
                                                </div>
                                            </td>

                                            <td>
                                                {bill.department || "Other"}
                                            </td>

                                            <td>
                                                {bill.serviceName || "N/A"}
                                            </td>

                                            <td>
                                                {formatCurrency(getTotal(bill))}
                                            </td>

                                            <td>
                                                {formatCurrency(getPaid(bill))}
                                            </td>

                                            <td>
                                                {formatCurrency(getBalance(bill))}
                                            </td>

                                            <td>
                                                <span
                                                    className={`invoice-status ${status.toLowerCase()}`}
                                                >
                                                    {status}
                                                </span>
                                            </td>

                                            <td>{getBillDate(bill)}</td>

                                            <td>
                                                <button
                                                    type="button"
                                                    className="invoice-view-btn"
                                                    onClick={() => openInvoice(bill, index)}
                                                    title="View invoice"
                                                >
                                                    <Eye size={16} />
                                                    View
                                                </button>
                                            </td>

                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan="10">
                                        <div className="invoice-empty">
                                            <Receipt size={34} />

                                            <strong>
                                                {validBills.length === 0
                                                    ? "No invoices available"
                                                    : "No matching invoices found"}
                                            </strong>

                                            <span>
                                                {validBills.length === 0
                                                    ? "Invoices will appear here after bills are created."
                                                    : "Try another search term or status filter."}
                                            </span>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>

                    </table>
                </div>

                <div className="invoice-footer">
                    <span>
                        Showing {filteredBills.length} of {validBills.length} invoices
                    </span>

                    <span>
                        Total invoice value: {formatCurrency(totalAmount)}
                    </span>
                </div>

            </div>

            {/* Receipt details modal */}
            {selectedBill && (
                <div
                    className="invoice-modal-overlay"
                    onClick={closeInvoice}
                >

                    <div
                        className="invoice-receipt-modal"
                        onClick={(e) => e.stopPropagation()}
                    >

                        <div className="invoice-modal-actions no-print">
                            <h2>Invoice Details</h2>

                            <button
                                type="button"
                                className="invoice-close-btn"
                                onClick={closeInvoice}
                                aria-label="Close invoice"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {/* Printable receipt */}
                        <div className="receipt-print-area">

                            <div className="receipt-header">

                                <div className="receipt-brand">
                                    <div className="receipt-logo">H</div>

                                    <div>
                                        <h2>Hospital</h2>
                                        <p>Hospital Management System</p>
                                    </div>
                                </div>

                                <div className="receipt-title">
                                    <h1>INVOICE / RECEIPT</h1>
                                    <span>{getStatus(selectedBill)}</span>
                                </div>

                            </div>

                            <div className="receipt-divider" />

                            <div className="receipt-info-grid">

                                <div>
                                    <span>Invoice Number</span>
                                    <strong>
                                        {selectedBill.billNumber || "N/A"}
                                    </strong>
                                </div>

                                <div>
                                    <span>Invoice Date</span>
                                    <strong>
                                        {getBillDate(selectedBill)}
                                    </strong>
                                </div>

                                <div>
                                    <span>Patient Name</span>
                                    <strong>
                                        {selectedBill.patientName || "N/A"}
                                    </strong>
                                </div>

                                <div>
                                    <span>Patient ID</span>
                                    <strong>
                                        {selectedBill.patientId || "N/A"}
                                    </strong>
                                </div>

                                <div>
                                    <span>Department</span>
                                    <strong>
                                        {selectedBill.department || "Other"}
                                    </strong>
                                </div>

                                <div>
                                    <span>Payment Method</span>
                                    <strong>
                                        {selectedBill.paymentMethod || "Not recorded"}
                                    </strong>
                                </div>

                            </div>

                            <table className="receipt-table">

                                <thead>
                                    <tr>
                                        <th>Description</th>
                                        <th>Amount</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    <tr>
                                        <td>
                                            {selectedBill.serviceName || "Hospital Service"}
                                        </td>

                                        <td>
                                            {formatCurrency(getTotal(selectedBill))}
                                        </td>
                                    </tr>
                                </tbody>

                            </table>

                            <div className="receipt-total-section">

                                <div>
                                    <span>Total Amount</span>
                                    <strong>
                                        {formatCurrency(getTotal(selectedBill))}
                                    </strong>
                                </div>

                                <div>
                                    <span>Paid Amount</span>
                                    <strong>
                                        {formatCurrency(getPaid(selectedBill))}
                                    </strong>
                                </div>

                                <div className="receipt-balance">
                                    <span>Outstanding Balance</span>
                                    <strong>
                                        {formatCurrency(getBalance(selectedBill))}
                                    </strong>
                                </div>

                            </div>

                            <div className="receipt-thankyou">
                                Thank you. Please keep this receipt for your records.
                            </div>

                        </div>

                        <div className="receipt-modal-footer no-print">

                            <button
                                type="button"
                                className="invoice-cancel-btn"
                                onClick={closeInvoice}
                            >
                                Close
                            </button>

                            <button
                                type="button"
                                className="invoice-print-btn"
                                onClick={printReceipt}
                            >
                                <Printer size={17} />
                                Print Receipt
                            </button>

                        </div>

                    </div>
                </div>
            )}

        </div>
    );
}
