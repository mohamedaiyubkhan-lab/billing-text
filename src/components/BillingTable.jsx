
import React from "react";
import { Eye, CreditCard } from "lucide-react";
import { formatCurrency, getBillStatus } from "../utils/billingHelpers";

export default function BillingTable({
    bills = [],
    onView,
    onPayment,
}) {
    const safeBills = Array.isArray(bills) ? bills : [];

    const getStatusClass = (status) => {
        const safeStatus = String(status || "Pending").toLowerCase();

        if (safeStatus === "paid") return "paid";
        if (safeStatus === "partial") return "partial";
        return "pending";
    };

    return (
        <div className="billing-table-wrapper">
            <table className="billing-table">
                <thead>
                    <tr>
                        <th>Invoice No.</th>
                        <th>Patient Name</th>
                        <th>Department</th>
                        <th>Amount</th>
                        <th>Paid Amount</th>
                        <th>Status</th>
                        <th>Date</th>
                        <th>Actions</th>
                    </tr>
                </thead>

                <tbody>
                    {safeBills.length > 0 ? (
                        safeBills.map((bill, index) => {
                            const status = getBillStatus(bill || {});

                            return (
                                <tr key={bill?.id || bill?.billNumber || index}>
                                    <td>{bill?.billNumber || "N/A"}</td>

                                    <td>{bill?.patientName || "Unknown Patient"}</td>

                                    <td>{bill?.department || "Other"}</td>

                                    <td>
                                        {formatCurrency(
                                            bill?.amount ?? bill?.totalAmount ?? 0
                                        )}
                                    </td>

                                    <td>
                                        {formatCurrency(bill?.paidAmount ?? 0)}
                                    </td>

                                    <td>
                                        <span className={`status-badge ${getStatusClass(status)}`}>
                                            {status}
                                        </span>
                                    </td>

                                    <td>{bill?.date || "N/A"}</td>

                                    <td>
                                        <div className="table-actions">
                                            <button
                                                type="button"
                                                title="View Invoice"
                                                onClick={() => onView?.(bill)}
                                            >
                                                <Eye size={17} />
                                            </button>

                                            {status !== "Paid" && (
                                                <button
                                                    type="button"
                                                    title="Collect Payment"
                                                    onClick={() => onPayment?.(bill)}
                                                >
                                                    <CreditCard size={17} />
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            );
                        })
                    ) : (
                        <tr>
                            <td colSpan="8" className="empty-table">
                                No billing records found.
                            </td>
                        </tr>
                    )}
                </tbody>
            </table>
        </div>
    );
}
