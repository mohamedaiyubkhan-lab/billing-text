
import React, { useEffect, useMemo, useState } from "react";

import {
    Search,
    Clock,
    Receipt,
    Wallet,
    AlertCircle,
    CheckCircle,
    IndianRupee,
    CreditCard
} from "lucide-react";

import { getData, BILLING_KEY } from "../../utils/storage";
import { formatCurrency } from "../../utils/billingHelpers";
import "../../styles/PendingBills.css";

export default function PendingBills({ onNavigate }) {
    const [bills, setBills] = useState(() => {
        const data = getData(BILLING_KEY, []);
        return Array.isArray(data) ? data : [];
    });

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");

    // Calculate invoice amounts safely.
    const getTotal = (bill) =>
        Math.max(0, Number(bill?.amount ?? bill?.totalAmount ?? 0) || 0);

    const getPaid = (bill) =>
        Math.max(0, Number(bill?.paidAmount ?? 0) || 0);

    const getBalance = (bill) =>
        Math.max(0, getTotal(bill) - getPaid(bill));

    const getStatus = (bill) => {
        const total = getTotal(bill);
        const paid = getPaid(bill);

        if (total > 0 && paid >= total) return "Paid";
        if (paid > 0) return "Partial";
        return "Pending";
    };

    // Refresh bills whenever the central billing ledger changes.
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

    // Keep only valid invoices with an outstanding balance.
    const pendingBills = useMemo(() => {
        return bills.filter(
            (bill) =>
                bill &&
                typeof bill === "object" &&
                getBalance(bill) > 0
        );
    }, [bills]);

    const totalPending = pendingBills.reduce(
        (sum, bill) => sum + getBalance(bill),
        0
    );

    const totalBilled = pendingBills.reduce(
        (sum, bill) => sum + getTotal(bill),
        0
    );

    const totalPaid = pendingBills.reduce(
        (sum, bill) => sum + getPaid(bill),
        0
    );

    const pendingCount = pendingBills.filter(
        (bill) => getStatus(bill) === "Pending"
    ).length;

    const partialCount = pendingBills.filter(
        (bill) => getStatus(bill) === "Partial"
    ).length;

    // Search and status filtering.
    const filteredBills = useMemo(() => {
        const query = search.trim().toLowerCase();

        return pendingBills.filter((bill) => {
            const matchesSearch = [
                bill.billNumber,
                bill.patientName,
                bill.patientId,
                bill.department,
                bill.serviceName
            ].some((value) =>
                String(value || "").toLowerCase().includes(query)
            );

            const matchesStatus =
                statusFilter === "All" ||
                getStatus(bill) === statusFilter;

            return matchesSearch && matchesStatus;
        });
    }, [pendingBills, search, statusFilter]);

    // Navigate to the central payment collection module.
    const openPaymentCollection = () => {
        if (typeof onNavigate === "function") {
            onNavigate("Payment Collection");
        }
    };

    return (
        <div className="pending-page">

            {/* Page heading */}
            <div className="pending-page-heading">
                <div>
                    <h1>Pending Bills</h1>
                    <p>
                        Track outstanding patient invoices and manage pending payments.
                    </p>
                </div>

                <button
                    type="button"
                    className="pending-primary-btn"
                    onClick={openPaymentCollection}
                >
                    <CreditCard size={17} />
                    Collect Payment
                </button>
            </div>

            {/* Summary cards */}
            <div className="pending-summary-grid">

                <div className="pending-summary-card">
                    <div className="pending-icon blue">
                        <Receipt size={21} />
                    </div>
                    <div>
                        <span>Outstanding Bills</span>
                        <h2>{pendingBills.length}</h2>
                        <p>Unpaid and partially paid invoices</p>
                    </div>
                </div>

                <div className="pending-summary-card">
                    <div className="pending-icon orange">
                        <IndianRupee size={21} />
                    </div>
                    <div>
                        <span>Pending Amount</span>
                        <h2>{formatCurrency(totalPending)}</h2>
                        <p>Total outstanding balance</p>
                    </div>
                </div>

                <div className="pending-summary-card">
                    <div className="pending-icon green">
                        <Wallet size={21} />
                    </div>
                    <div>
                        <span>Amount Already Paid</span>
                        <h2>{formatCurrency(totalPaid)}</h2>
                        <p>Collected against these bills</p>
                    </div>
                </div>

                <div className="pending-summary-card">
                    <div className="pending-icon purple">
                        <Clock size={21} />
                    </div>
                    <div>
                        <span>Partial Payments</span>
                        <h2>{partialCount}</h2>
                        <p>Invoices with remaining balance</p>
                    </div>
                </div>

            </div>

            {/* Pending bills table */}
            <div className="pending-panel">

                <div className="pending-panel-heading">
                    <div>
                        <h2>Outstanding Invoice Management</h2>
                        <p>
                            Current unpaid and partially paid patient invoices.
                        </p>
                    </div>

                    <div className="pending-table-tools">

                        <div className="pending-search">
                            <Search size={17} />
                            <input
                                type="text"
                                placeholder="Search patient or invoice..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>

                        <select
                            className="pending-filter"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                        >
                            <option value="All">All Status</option>
                            <option value="Pending">Pending</option>
                            <option value="Partial">Partial</option>
                        </select>

                    </div>
                </div>

                <div className="pending-table-wrap">
                    <table className="pending-table">

                        <thead>
                            <tr>
                                <th>Invoice No.</th>
                                <th>Patient Details</th>
                                <th>Department</th>
                                <th>Total Amount</th>
                                <th>Paid Amount</th>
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

                                    return (
                                        <tr key={bill.id || index}>
                                            <td>
                                                <strong>
                                                    {bill.billNumber || "N/A"}
                                                </strong>
                                            </td>

                                            <td>
                                                <div className="pending-patient">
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
                                                {formatCurrency(getTotal(bill))}
                                            </td>

                                            <td>
                                                {formatCurrency(getPaid(bill))}
                                            </td>

                                            <td>
                                                <strong className="pending-balance">
                                                    {formatCurrency(getBalance(bill))}
                                                </strong>
                                            </td>

                                            <td>
                                                <span
                                                    className={`pending-status ${status.toLowerCase()}`}
                                                >
                                                    {status === "Pending" ? (
                                                        <AlertCircle size={13} />
                                                    ) : (
                                                        <Clock size={13} />
                                                    )}
                                                    {status}
                                                </span>
                                            </td>

                                            <td>
                                                {bill.date || "N/A"}
                                            </td>

                                            <td>
                                                <button
                                                    type="button"
                                                    className="pending-collect-btn"
                                                    onClick={openPaymentCollection}
                                                >
                                                    Collect
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan="9">
                                        <div className="pending-empty">
                                            <CheckCircle size={35} />

                                            <strong>
                                                {pendingBills.length === 0
                                                    ? "No Outstanding Bills"
                                                    : "No Matching Bills Found"}
                                            </strong>

                                            <span>
                                                {pendingBills.length === 0
                                                    ? "All current invoices are fully paid, or no invoices have been created yet."
                                                    : "Try changing your search or status filter."}
                                            </span>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>

                    </table>
                </div>

                <div className="pending-table-footer">
                    <span>
                        Showing {filteredBills.length} of {pendingBills.length} outstanding invoices
                    </span>

                    <span>
                        Pending: {pendingCount} | Partial: {partialCount}
                    </span>
                </div>

            </div>

            {/* Bottom summary */}
            <div className="pending-bottom-summary">

                <div>
                    <span>Total Outstanding Invoice Value</span>
                    <strong>{formatCurrency(totalBilled)}</strong>
                </div>

                <div>
                    <span>Amount Collected</span>
                    <strong>{formatCurrency(totalPaid)}</strong>
                </div>

                <div>
                    <span>Remaining Balance</span>
                    <strong className="pending-highlight">
                        {formatCurrency(totalPending)}
                    </strong>
                </div>

            </div>

        </div>
    );
}
