
import React from "react";
import { X, Printer } from "lucide-react";
import { formatCurrency } from "../utils/billingHelpers";

export default function InvoiceModal({ bill, onClose }) {
    if (!bill) return null;

    return (
        <div className="modal-overlay">
            <div className="invoice-modal">
                <div className="modal-header">
                    <h2>Invoice Details</h2>
                    <button onClick={onClose}><X /></button>
                </div>

                <div className="invoice-content">
                    <h2>HOSPITAL INVOICE</h2>
                    <p>Invoice ID: {bill.id}</p>
                    <p>Patient Name: {bill.patientName}</p>
                    <p>Patient ID: {bill.patientId}</p>
                    <p>Department: {bill.department}</p>
                    <p>Date: {bill.date}</p>
                    <hr />
                    <p>Description: {bill.description}</p>
                    <p>Total Amount: {formatCurrency(bill.amount)}</p>
                    <p>Paid Amount: {formatCurrency(bill.paid)}</p>
                    <h3>
                        Balance: {formatCurrency(bill.amount - bill.paid)}
                    </h3>
                    <p>Status: {bill.status}</p>
                </div>

                <button
                    className="primary-btn"
                    onClick={() => window.print()}
                >
                    <Printer size={17} /> Print Invoice
                </button>
            </div>
        </div>
    );
}
