
import React, { useEffect, useMemo, useState } from "react";

import {
    getData,
    saveData,
    BILLING_KEY,
    REFUND_KEY
} from "../../utils/storage";

import { formatCurrency } from "../../utils/billingHelpers";

export default function RefundManagement() {
    const [bills, setBills] = useState(() => {
        const data = getData(BILLING_KEY, []);
        return Array.isArray(data) ? data : [];
    });

    const [refunds, setRefunds] = useState(() => {
        const data = getData(REFUND_KEY, []);
        return Array.isArray(data) ? data : [];
    });

    const [search, setSearch] = useState("");

    // Refresh billing and refund records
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

    // Helpers
    const getBillId = (bill) => {
        return String(bill.id ?? bill.billNumber ?? "");
    };

    const getBillNumber = (bill) => {
        return bill.billNumber || bill.id || "N/A";
    };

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

    // Pending refunds reserve part of the amount already paid.
    // Approved refunds have already been deducted from paidAmount.
    const getPendingRefundAmount = (bill) => {
        const billId = getBillId(bill);

        return refunds
            .filter(
                (refund) =>
                    String(refund.invoiceId) === billId &&
                    refund.status === "Pending"
            )
            .reduce(
                (sum, refund) => sum + (Number(refund.amount) || 0),
                0
            );
    };

    const getRefundableAmount = (bill) => {
        return Math.max(
            0,
            getPaid(bill) - getPendingRefundAmount(bill)
        );
    };

    // Create refund request
    const requestRefund = (bill) => {
        const refundableAmount = getRefundableAmount(bill);

        if (refundableAmount <= 0) {
            alert("No refundable amount is available for this invoice.");
            return;
        }

        const enteredAmount = window.prompt(
            `Invoice: ${getBillNumber(bill)}\n` +
            `Maximum refundable amount: ${formatCurrency(refundableAmount)}\n\n` +
            "Enter refund amount:"
        );

        if (enteredAmount === null) return;

        const amount = Number(enteredAmount);

        if (
            !Number.isFinite(amount) ||
            amount <= 0 ||
            amount > refundableAmount
        ) {
            alert("Invalid refund amount. Please enter a valid amount.");
            return;
        }

        const reason = window.prompt(
            "Enter the reason for the refund:"
        );

        if (reason === null) return;

        if (!reason.trim()) {
            alert("Please enter a refund reason.");
            return;
        }

        const newRefund = {
            id: `REF${Date.now()}`,
            invoiceId: getBillId(bill),
            invoiceNumber: getBillNumber(bill),
            patientName: bill.patientName || "Unknown Patient",
            patientId: bill.patientId || "N/A",
            department: bill.department || "Other",
            amount,
            reason: reason.trim(),
            date: new Date().toISOString().slice(0, 10),
            status: "Pending"
        };

        const updatedRefunds = [...refunds, newRefund];

        const saved = saveData(REFUND_KEY, updatedRefunds);

        if (!saved) {
            alert("Unable to save refund request.");
            return;
        }

        setRefunds(updatedRefunds);

        window.dispatchEvent(new Event("refund-data-updated"));
        window.dispatchEvent(new Event("hospital-data-updated"));

        alert("Refund request created successfully.");
    };

    // Approve or reject a refund request
    const updateStatus = (refund, newStatus) => {
        if (refund.status !== "Pending") {
            alert("This refund request has already been processed.");
            return;
        }

        let updatedBills = bills;

        if (newStatus === "Approved") {
            const billIndex = bills.findIndex(
                (bill) => getBillId(bill) === String(refund.invoiceId)
            );

            if (billIndex === -1) {
                alert("Original invoice not found. Refund cannot be approved.");
                return;
            }

            const bill = bills[billIndex];
            const currentPaid = getPaid(bill);
            const refundAmount = Number(refund.amount) || 0;

            if (refundAmount <= 0 || refundAmount > currentPaid) {
                alert("Refund amount exceeds the available paid amount.");
                return;
            }

            const confirmed = window.confirm(
                `Approve refund of ${formatCurrency(refundAmount)}?\n\n` +
                `Invoice: ${getBillNumber(bill)}\n` +
                `Patient: ${bill.patientName || "Unknown Patient"}`
            );

            if (!confirmed) return;

            const newPaidAmount = Math.max(
                0,
                currentPaid - refundAmount
            );

            const newBalance = Math.max(
                0,
                getTotal(bill) - newPaidAmount
            );

            const newPaymentStatus =
                newPaidAmount >= getTotal(bill) && getTotal(bill) > 0
                    ? "Paid"
                    : newPaidAmount > 0
                        ? "Partial"
                        : "Pending";

            updatedBills = bills.map((item, index) => {
                if (index !== billIndex) return item;

                return {
                    ...item,
                    paidAmount: newPaidAmount,
                    pendingAmount: newBalance,
                    paymentStatus: newPaymentStatus,
                    status: newPaymentStatus,
                    lastRefundDate: new Date().toISOString().slice(0, 10)
                };
            });

            const billingSaved = saveData(BILLING_KEY, updatedBills);

            if (!billingSaved) {
                alert("Unable to update the invoice. Refund was not approved.");
                return;
            }
        } else if (newStatus === "Rejected") {
            const confirmed = window.confirm(
                "Are you sure you want to reject this refund request?"
            );

            if (!confirmed) return;
        }

        const updatedRefunds = refunds.map((item) =>
            item.id === refund.id
                ? {
                    ...item,
                    status: newStatus,
                    processedDate: new Date().toISOString().slice(0, 10)
                }
                : item
        );

        const refundSaved = saveData(REFUND_KEY, updatedRefunds);

        if (!refundSaved) {
            alert(
                "Refund status could not be saved. Please check the billing records."
            );
            return;
        }

        setBills(updatedBills);
        setRefunds(updatedRefunds);

        window.dispatchEvent(new Event("refund-data-updated"));
        window.dispatchEvent(new Event("hospital-data-updated"));

        alert(
            newStatus === "Approved"
                ? "Refund approved and invoice balance updated successfully."
                : "Refund request rejected."
        );
    };

    // Eligible invoices
    const eligibleBills = useMemo(() => {
        const query = search.trim().toLowerCase();

        return bills.filter((bill) => {
            if (!bill || typeof bill !== "object") return false;

            const refundable = getRefundableAmount(bill);

            const matchesSearch = [
                bill.id,
                bill.billNumber,
                bill.patientName,
                bill.patientId,
                bill.department
            ]
                .some((value) =>
                    String(value || "").toLowerCase().includes(query)
                );

            return refundable > 0 && matchesSearch;
        });
    }, [bills, refunds, search]);

    // Summary
    const totalRefunded = refunds
        .filter((refund) => refund.status === "Approved")
        .reduce(
            (sum, refund) => sum + (Number(refund.amount) || 0),
            0
        );

    const pendingRefunds = refunds.filter(
        (refund) => refund.status === "Pending"
    );

    const pendingRefundAmount = pendingRefunds.reduce(
        (sum, refund) => sum + (Number(refund.amount) || 0),
        0
    );

    const approvedCount = refunds.filter(
        (refund) => refund.status === "Approved"
    ).length;

    const rejectedCount = refunds.filter(
        (refund) => refund.status === "Rejected"
    ).length;

    return (
        <div className="billing-page">

            {/* Page heading */}
            <div className="page-heading">
                <div>
                    <h2>Refund Management</h2>
                    <p>
                        Manage patient refund requests and approvals.
                    </p>
                </div>
            </div>

            {/* Summary */}
            <div className="billing-summary-grid">

                <div className="billing-summary-card">
                    <span>Total Refund Requests</span>
                    <h3>{refunds.length}</h3>
                </div>

                <div className="billing-summary-card">
                    <span>Pending Refunds</span>
                    <h3>{pendingRefunds.length}</h3>
                    <p>{formatCurrency(pendingRefundAmount)}</p>
                </div>

                <div className="billing-summary-card">
                    <span>Approved Refunds</span>
                    <h3>{approvedCount}</h3>
                    <p>{formatCurrency(totalRefunded)}</p>
                </div>

                <div className="billing-summary-card">
                    <span>Rejected Refunds</span>
                    <h3>{rejectedCount}</h3>
                </div>

            </div>

            {/* Eligible bills */}
            <div className="billing-panel">

                <h3>Eligible Bills</h3>

                <input
                    className="standalone-search"
                    placeholder="Search invoice or patient..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                />

                <div className="table-wrapper">
                    <table className="billing-table">

                        <thead>
                            <tr>
                                <th>Invoice</th>
                                <th>Patient</th>
                                <th>Department</th>
                                <th>Total Amount</th>
                                <th>Paid Amount</th>
                                <th>Refundable Amount</th>
                                <th>Action</th>
                            </tr>
                        </thead>

                        <tbody>
                            {eligibleBills.length > 0 ? (
                                eligibleBills.map((bill, index) => (
                                    <tr key={getBillId(bill) || index}>
                                        <td>
                                            {getBillNumber(bill)}
                                        </td>

                                        <td>
                                            {bill.patientName || "Unknown Patient"}
                                            <br />
                                            <small>{bill.patientId || "N/A"}</small>
                                        </td>

                                        <td>{bill.department || "Other"}</td>

                                        <td>
                                            {formatCurrency(getTotal(bill))}
                                        </td>

                                        <td>
                                            {formatCurrency(getPaid(bill))}
                                        </td>

                                        <td>
                                            {formatCurrency(getRefundableAmount(bill))}
                                        </td>

                                        <td>
                                            <button
                                                type="button"
                                                className="primary-btn"
                                                onClick={() => requestRefund(bill)}
                                            >
                                                Request Refund
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="7">
                                        No eligible invoices found.
                                    </td>
                                </tr>
                            )}
                        </tbody>

                    </table>
                </div>
            </div>

            {/* Refund requests */}
            <div className="billing-panel">

                <h3>Refund Requests</h3>

                <div className="table-wrapper">
                    <table className="billing-table">

                        <thead>
                            <tr>
                                <th>Refund ID</th>
                                <th>Invoice ID</th>
                                <th>Patient</th>
                                <th>Department</th>
                                <th>Amount</th>
                                <th>Reason</th>
                                <th>Date</th>
                                <th>Status</th>
                                <th>Action</th>
                            </tr>
                        </thead>

                        <tbody>
                            {refunds.length > 0 ? (
                                refunds.map((refund) => (
                                    <tr key={refund.id}>

                                        <td>{refund.id}</td>

                                        <td>
                                            {refund.invoiceNumber || refund.invoiceId}
                                        </td>

                                        <td>
                                            {refund.patientName}
                                            <br />
                                            <small>{refund.patientId}</small>
                                        </td>

                                        <td>{refund.department || "Other"}</td>

                                        <td>
                                            {formatCurrency(refund.amount)}
                                        </td>

                                        <td>{refund.reason || "N/A"}</td>

                                        <td>{refund.date || "N/A"}</td>

                                        <td>
                                            <span
                                                className={`refund-status ${(refund.status || "Pending").toLowerCase()}`}
                                            >
                                                {refund.status || "Pending"}
                                            </span>
                                        </td>

                                        <td>
                                            {refund.status === "Pending" ? (
                                                <>
                                                    <button
                                                        type="button"
                                                        className="approve-btn"
                                                        onClick={() =>
                                                            updateStatus(refund, "Approved")
                                                        }
                                                    >
                                                        Approve
                                                    </button>

                                                    <button
                                                        type="button"
                                                        className="reject-btn"
                                                        onClick={() =>
                                                            updateStatus(refund, "Rejected")
                                                        }
                                                    >
                                                        Reject
                                                    </button>
                                                </>
                                            ) : (
                                                <span>
                                                    {refund.status === "Approved"
                                                        ? "Processed"
                                                        : "Closed"}
                                                </span>
                                            )}
                                        </td>

                                    </tr>
                                ))
                            ) : (
                                <tr>
                                    <td colSpan="9">
                                        No refund requests found.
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
