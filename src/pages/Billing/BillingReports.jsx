
import React, { useEffect, useMemo, useState } from "react";
import { Download } from "lucide-react";

import {
    getData,
    BILLING_KEY,
    REFUND_KEY
} from "../../utils/storage";

import { formatCurrency } from "../../utils/billingHelpers";

import "../../styles/BillingReports.css";

export default function BillingReports() {
    const [bills, setBills] = useState(() => {
        const data = getData(BILLING_KEY, []);
        return Array.isArray(data) ? data : [];
    });

    const [refunds, setRefunds] = useState(() => {
        const data = getData(REFUND_KEY, []);
        return Array.isArray(data) ? data : [];
    });

    const [period, setPeriod] = useState("All");

    // Refresh billing and refund information
    useEffect(() => {
        const refreshData = () => {
            const savedBills = getData(BILLING_KEY, []);
            const savedRefunds = getData(REFUND_KEY, []);

            setBills(Array.isArray(savedBills) ? savedBills : []);
            setRefunds(Array.isArray(savedRefunds) ? savedRefunds : []);
        };

        window.addEventListener("hospital-data-updated", refreshData);
        window.addEventListener("billing-data-updated", refreshData);
        window.addEventListener("refund-data-updated", refreshData);
        window.addEventListener("storage", refreshData);
        window.addEventListener("focus", refreshData);

        return () => {
            window.removeEventListener("hospital-data-updated", refreshData);
            window.removeEventListener("billing-data-updated", refreshData);
            window.removeEventListener("refund-data-updated", refreshData);
            window.removeEventListener("storage", refreshData);
            window.removeEventListener("focus", refreshData);
        };
    }, []);

    // Amount helpers
    const getTotal = (bill) => {
        return Math.max(
            0,
            Number(bill.amount ?? bill.totalAmount ?? 0) || 0
        );
    };

    const getPaid = (bill) => {
        return Math.max(
            0,
            Number(bill.paidAmount ?? bill.paid ?? 0) || 0
        );
    };

    const getBalance = (bill) => {
        return Math.max(0, getTotal(bill) - getPaid(bill));
    };

    // Convert invoice date safely
    const getBillDate = (bill) => {
        const value = bill.date || bill.createdAt || bill.invoiceDate;

        if (!value) return null;

        const date = new Date(value);

        return Number.isNaN(date.getTime()) ? null : date;
    };

    // Check whether a date belongs to the selected period
    const matchesPeriod = (dateValue) => {
        if (period === "All") return true;

        if (!dateValue) return false;

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) return false;

        const now = new Date();

        if (period === "Today") {
            return date.toDateString() === now.toDateString();
        }

        if (period === "This Month") {
            return (
                date.getMonth() === now.getMonth() &&
                date.getFullYear() === now.getFullYear()
            );
        }

        if (period === "This Year") {
            return date.getFullYear() === now.getFullYear();
        }

        return true;
    };

    // Filter invoices
    const filtered = useMemo(() => {
        return bills.filter((bill) => {
            if (!bill || typeof bill !== "object") return false;

            return matchesPeriod(getBillDate(bill));
        });
    }, [bills, period]);

    // Filter approved refunds for the selected period
    const filteredRefunds = useMemo(() => {
        return refunds.filter((refund) => {
            return (
                refund &&
                refund.status === "Approved" &&
                matchesPeriod(refund.date || refund.processedDate)
            );
        });
    }, [refunds, period]);

    // Summary calculations
    const total = filtered.reduce(
        (sum, bill) => sum + getTotal(bill),
        0
    );

    // Current paidAmount reflects the amount retained after approved refunds
    const collected = filtered.reduce(
        (sum, bill) => sum + getPaid(bill),
        0
    );

    const balance = filtered.reduce(
        (sum, bill) => sum + getBalance(bill),
        0
    );

    const totalRefunded = filteredRefunds.reduce(
        (sum, refund) => sum + (Number(refund.amount) || 0),
        0
    );

    const pendingCount = filtered.filter(
        (bill) => getBalance(bill) > 0 && getPaid(bill) === 0
    ).length;

    const partialCount = filtered.filter(
        (bill) => getPaid(bill) > 0 && getBalance(bill) > 0
    ).length;

    const paidCount = filtered.filter(
        (bill) => getTotal(bill) > 0 && getPaid(bill) >= getTotal(bill)
    ).length;

    // Department list, including departments not in the default list
    const departments = useMemo(() => {
        const defaults = [
            "OPD",
            "Laboratory",
            "Radiology",
            "Pharmacy"
        ];

        const actualDepartments = filtered.map(
            (bill) => bill.department || "Other"
        );

        return [...new Set([...defaults, ...actualDepartments])];
    }, [filtered]);

    // Department-wise revenue
    const getDepartmentRevenue = (department) => {
        return filtered
            .filter(
                (bill) => (bill.department || "Other") === department
            )
            .reduce(
                (sum, bill) => sum + getPaid(bill),
                0
            );
    };

    // Export CSV report
    const exportReport = () => {
        const refundByInvoice = {};

        filteredRefunds.forEach((refund) => {
            const invoiceId = String(refund.invoiceId);

            refundByInvoice[invoiceId] =
                (refundByInvoice[invoiceId] || 0) +
                (Number(refund.amount) || 0);
        });

        const rows = [
            [
                "Invoice Number",
                "Patient Name",
                "Patient ID",
                "Department",
                "Service",
                "Date",
                "Total Amount",
                "Paid Amount",
                "Outstanding Balance",
                "Approved Refund"
            ],

            ...filtered.map((bill) => {
                const invoiceId = String(
                    bill.id ?? bill.billNumber ?? ""
                );

                return [
                    bill.billNumber || bill.id || "N/A",
                    bill.patientName || "N/A",
                    bill.patientId || "N/A",
                    bill.department || "Other",
                    bill.serviceName || "N/A",
                    bill.date || bill.createdAt || "N/A",
                    getTotal(bill),
                    getPaid(bill),
                    getBalance(bill),
                    refundByInvoice[invoiceId] || 0
                ];
            })
        ];

        const csv = rows
            .map((row) =>
                row
                    .map((value) =>
                        `"${String(value ?? "").replace(/"/g, '""')}"`
                    )
                    .join(",")
            )
            .join("\n");

        const blob = new Blob(
            ["\uFEFF" + csv],
            { type: "text/csv;charset=utf-8;" }
        );

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");
        link.href = url;
        link.download = `hospital-billing-report-${period
            .toLowerCase()
            .replace(/\s+/g, "-")}.csv`;

        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        URL.revokeObjectURL(url);
    };

    return (
        <div className="billing-page">

            {/* Page heading */}
            <div className="page-heading">
                <div>
                    <h2>Billing Reports</h2>
                    <p>
                        Analyze hospital revenue and billing transactions.
                    </p>
                </div>

                <button
                    type="button"
                    className="primary-btn"
                    onClick={exportReport}
                    disabled={filtered.length === 0}
                >
                    <Download size={17} />
                    Export Report
                </button>
            </div>

            {/* Report period filter */}
            <div className="billing-panel report-filter">
                <label>Report Period</label>

                <select
                    value={period}
                    onChange={(e) => setPeriod(e.target.value)}
                >
                    <option value="All">All</option>
                    <option value="Today">Today</option>
                    <option value="This Month">This Month</option>
                    <option value="This Year">This Year</option>
                </select>
            </div>

            {/* Summary cards */}
            <div className="stats-grid">

                <div className="report-card">
                    <span>Total Billing</span>
                    <h2>{formatCurrency(total)}</h2>
                </div>

                <div className="report-card">
                    <span>Net Collected</span>
                    <h2>{formatCurrency(collected)}</h2>
                </div>

                <div className="report-card">
                    <span>Outstanding Balance</span>
                    <h2>{formatCurrency(balance)}</h2>
                </div>

                <div className="report-card">
                    <span>Total Invoices</span>
                    <h2>{filtered.length}</h2>
                </div>

                <div className="report-card">
                    <span>Approved Refunds</span>
                    <h2>{formatCurrency(totalRefunded)}</h2>
                </div>

                <div className="report-card">
                    <span>Paid Invoices</span>
                    <h2>{paidCount}</h2>
                </div>

                <div className="report-card">
                    <span>Partial Invoices</span>
                    <h2>{partialCount}</h2>
                </div>

                <div className="report-card">
                    <span>Pending Invoices</span>
                    <h2>{pendingCount}</h2>
                </div>

            </div>

            {/* Department-wise revenue */}
            <div className="billing-panel">

                <h3>Department-wise Revenue</h3>

                {departments.map((dept) => {
                    const amount = getDepartmentRevenue(dept);

                    const percentage = collected > 0
                        ? Math.min((amount / collected) * 100, 100)
                        : 0;

                    return (
                        <div className="revenue-row" key={dept}>

                            <div className="revenue-info">
                                <strong>{dept}</strong>
                                <span>{formatCurrency(amount)}</span>
                            </div>

                            <div className="revenue-track">
                                <div
                                    className="revenue-fill"
                                    style={{
                                        width: `${percentage}%`
                                    }}
                                />
                            </div>

                        </div>
                    );
                })}

            </div>

            {/* Report details */}
            <div className="billing-panel">

                <h3>Billing Report Details</h3>

                <div className="table-wrapper">
                    <table className="billing-table">

                        <thead>
                            <tr>
                                <th>Invoice</th>
                                <th>Patient</th>
                                <th>Department</th>
                                <th>Date</th>
                                <th>Total</th>
                                <th>Paid</th>
                                <th>Balance</th>
                            </tr>
                        </thead>

                        <tbody>
                            {filtered.length > 0 ? (
                                filtered.map((bill, index) => (
                                    <tr
                                        key={
                                            bill.id ??
                                            bill.billNumber ??
                                            index
                                        }
                                    >
                                        <td>
                                            {bill.billNumber || bill.id || "N/A"}
                                        </td>

                                        <td>
                                            {bill.patientName || "N/A"}
                                        </td>

                                        <td>
                                            {bill.department || "Other"}
                                        </td>

                                        <td>
                                            {bill.date || bill.createdAt || "N/A"}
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
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="7">
                                        No billing records found for this period.
                                    </td>
                                </tr>
                            )}
                        </tbody>

                    </table>
                </div>

            </div>

        </div>
    );
}
