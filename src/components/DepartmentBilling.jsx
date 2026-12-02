
import React, { useEffect, useMemo, useState } from "react";

import {
    Plus,
    Search,
    Trash2,
    Eye,
    CreditCard,
    FileText,
    Wallet,
    Clock,
    Receipt,
    X,
    ArrowLeft
} from "lucide-react";

import {
    getData,
    saveData,
    BILLING_KEY
} from "../utils/storage";

import {
    formatCurrency,
    generateBillNumber
} from "../utils/billingHelpers";

import "../styles/OPDBilling.css";

const PATIENT_KEY = "hospitalPatients";
const DIAGNOSTIC_BILLING_KEY = "doctorDiagnosticBillingRequests";
const emptyForm = {
    patientName: "",
    patientId: "",
    age: "",
    email: "",
    phone: "",
    gender: "",
    address: "",
    serviceName: "",
    amount: "",
    paidAmount: "0",
    paymentMethod: "Cash"
};

const emptyPaymentForm = {
    amount: "",
    paymentMethod: "Cash"
};

// Patient ID helper
const getPatientId = (patient) =>
    String(
        patient?.patientId ??
        patient?.patientID ??
        patient?.patient_id ??
        patient?.uhid ??
        patient?.id ??
        ""
    ).trim();

// Patient name helper
const getPatientName = (patient) =>
    String(
        patient?.patientName ??
        patient?.patient_name ??
        patient?.name ??
        patient?.fullName ??
        patient?.full_name ??
        ""
    ).trim();

// Patient details helper
const getPatientDetails = (patient) => ({
    patientId: getPatientId(patient),
    patientName: getPatientName(patient),

    age:
        patient?.age ??
        patient?.patientAge ??
        patient?.patient_age ??
        "",

    email:
        patient?.email ??
        patient?.emailId ??
        patient?.email_id ??
        "",

    phone:
        patient?.phone ??
        patient?.phoneNumber ??
        patient?.phone_number ??
        patient?.mobile ??
        patient?.mobileNumber ??
        "",

    gender:
        patient?.gender ??
        patient?.sex ??
        "",

    address:
        patient?.address ??
        patient?.patientAddress ??
        patient?.patient_address ??
        ""
});

// Number helper
const getNumber = (value) => {
    const number = Number(value);

    return Number.isFinite(number)
        ? Math.max(0, number)
        : 0;
};

// Billing calculations
const getBillTotal = (bill) =>
    getNumber(bill?.amount ?? bill?.totalAmount ?? 0);

const getBillPaid = (bill) =>
    Math.min(
        getBillTotal(bill),
        getNumber(bill?.paidAmount ?? bill?.paid ?? 0)
    );

const getStatus = (total, paid) => {
    if (total > 0 && paid >= total) return "Paid";
    if (paid > 0) return "Partial";
    return "Pending";
};

export default function DepartmentBilling({
    title,
    description,
    department
}) {
    const [diagnosticRequests, setDiagnosticRequests] = useState(() => {
        const data = getData(DIAGNOSTIC_BILLING_KEY, []);
        return Array.isArray(data) ? data : [];
    });

    const [selectedDiagnosticRequestId, setSelectedDiagnosticRequestId] =
        useState("");
    // Invoice records
    const [bills, setBills] = useState(() => {
        const data = getData(BILLING_KEY, []);
        return Array.isArray(data) ? data : [];
    });

    // Registered patients
    const [patients, setPatients] = useState(() => {
        const data = getData(PATIENT_KEY, []);
        return Array.isArray(data) ? data : [];
    });

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");
    const [activeTab, setActiveTab] = useState("Invoices");

    // Create invoice form
    const [showForm, setShowForm] = useState(false);
    const [manualPatient, setManualPatient] = useState(false);
    const [form, setForm] = useState({ ...emptyForm });
    const [patientLookupStatus, setPatientLookupStatus] = useState("");

    // Payment form
    const [showPaymentForm, setShowPaymentForm] = useState(false);
    const [selectedBill, setSelectedBill] = useState(null);
    const [paymentForm, setPaymentForm] = useState({ ...emptyPaymentForm });

    // Separate invoice details page
    const [viewedBill, setViewedBill] = useState(null);

    // Refresh shared data
    useEffect(() => {
        const updateData = () => {
            const savedBills = getData(BILLING_KEY, []);
            const savedPatients = getData(PATIENT_KEY, []);
            const savedRequests = getData(DIAGNOSTIC_BILLING_KEY, []);

            setDiagnosticRequests(
                Array.isArray(savedRequests) ? savedRequests : []
            );
            setBills(Array.isArray(savedBills) ? savedBills : []);
            setPatients(Array.isArray(savedPatients) ? savedPatients : []);
        };

        window.addEventListener("hospital-data-updated", updateData);
        window.addEventListener("patient-data-updated", updateData);
        window.addEventListener("billing-data-updated", updateData);
        window.addEventListener("storage", updateData);
        window.addEventListener("focus", updateData);
        window.addEventListener(
            "diagnostic-billing-requests-updated",
            updateData
        );
        return () => {
            window.removeEventListener("hospital-data-updated", updateData);
            window.removeEventListener("patient-data-updated", updateData);
            window.removeEventListener("billing-data-updated", updateData);
            window.removeEventListener("storage", updateData);
            window.removeEventListener("focus", updateData);
            window.removeEventListener(
                "diagnostic-billing-requests-updated",
                updateData
            );
        };
    }, []);

    // Department invoices only
    const departmentBills = useMemo(() => {
        return bills.filter(
            (bill) =>
                String(bill?.department || "").trim().toLowerCase() ===
                String(department || "").trim().toLowerCase()
        );
    }, [bills, department]);

    // Summary calculations
    const totalAmount = departmentBills.reduce(
        (sum, bill) => sum + getBillTotal(bill),
        0
    );

    const totalPaid = departmentBills.reduce(
        (sum, bill) => sum + getBillPaid(bill),
        0
    );

    const pendingAmount = Math.max(0, totalAmount - totalPaid);

    // Search and filters
    const filteredBills = departmentBills.filter((bill) => {
        const text = search.trim().toLowerCase();

        const status = getStatus(
            getBillTotal(bill),
            getBillPaid(bill)
        );

        const matchesSearch =
            String(bill?.billNumber || "").toLowerCase().includes(text) ||
            String(bill?.patientName || "").toLowerCase().includes(text) ||
            String(bill?.patientId || "").toLowerCase().includes(text) ||
            String(bill?.serviceName || "").toLowerCase().includes(text);

        const matchesStatus =
            statusFilter === "All" || status === statusFilter;

        const matchesTab =
            activeTab !== "Payments" || getBillPaid(bill) > 0;

        return matchesSearch && matchesStatus && matchesTab;
    });
    const normalizedDepartment = String(department || "")
        .trim()
        .toLowerCase();

    const availableDiagnosticRequests = diagnosticRequests.filter((request) => {
        const requestDepartment = String(request.department || "")
            .trim()
            .toLowerCase();

        const departmentMatches =
            normalizedDepartment === requestDepartment ||
            (normalizedDepartment === "lab" && requestDepartment === "laboratory");

        return (
            departmentMatches &&
            !request.billId &&
            request.status !== "Billed"
        );
    });

    const handleDiagnosticRequestSelect = (e) => {
        const requestId = e.target.value;

        setSelectedDiagnosticRequestId(requestId);

        if (!requestId) {
            setForm((previous) => ({
                ...previous,
                serviceName: ""
            }));
            return;
        }

        const request = availableDiagnosticRequests.find(
            (item) => item.requestId === requestId
        );

        if (!request) return;

        setManualPatient(false);
        setPatientLookupStatus("found");

        setForm((previous) => ({
            ...previous,

            patientName: request.patientName || "",
            patientId: request.patientId || "",
            age: request.age || "",
            email: request.email || "",
            phone: request.phone || "",
            gender: request.gender || "",
            address: request.address || "",

            serviceName: request.serviceName || request.testName || ""
        }));
    };

    const markDiagnosticRequestBilled = (requestId, billId) => {
        if (!requestId) return;

        try {
            const saved = getData(DIAGNOSTIC_BILLING_KEY, []);
            const requests = Array.isArray(saved) ? saved : [];

            const updatedRequests = requests.map((request) =>
                request.requestId === requestId
                    ? {
                        ...request,
                        status: "Billed",
                        billId,
                        billedAt: new Date().toISOString()
                    }
                    : request
            );

            localStorage.setItem(
                DIAGNOSTIC_BILLING_KEY,
                JSON.stringify(updatedRequests)
            );

            setDiagnosticRequests(updatedRequests);

            window.dispatchEvent(
                new Event("diagnostic-billing-requests-updated")
            );
        } catch (error) {
            console.error("Unable to update diagnostic billing request:", error);
        }
    };
    // Handle invoice form changes and patient lookup
    const handleChange = (e) => {
        const { name, value } = e.target;
        if (name === "patientId" && !manualPatient) {
            setSelectedDiagnosticRequestId("");
        }
        if (manualPatient && name === "patientId") {
            setForm((prev) => ({
                ...prev,
                patientId: value
            }));
            return;
        }

        if (name === "patientId") {
            const enteredId = value.trim();

            if (!enteredId) {
                setPatientLookupStatus("");

                setForm((prev) => ({
                    ...prev,
                    patientId: "",
                    patientName: "",
                    age: "",
                    email: "",
                    phone: "",
                    gender: "",
                    address: ""
                }));

                return;
            }

            const matchedPatient = patients.find(
                (patient) =>
                    getPatientId(patient).toLowerCase() ===
                    enteredId.toLowerCase()
            );

            if (matchedPatient) {
                setForm((prev) => ({
                    ...prev,
                    ...getPatientDetails(matchedPatient)
                }));

                setPatientLookupStatus("found");
            } else {
                setForm((prev) => ({
                    ...prev,
                    patientId: value,
                    patientName: "",
                    age: "",
                    email: "",
                    phone: "",
                    gender: "",
                    address: ""
                }));

                setPatientLookupStatus("notFound");
            }

            return;
        }

        setForm((prev) => ({
            ...prev,
            [name]: value
        }));
    };

    // Select registered patient or manual entry
    const handlePatientSelect = (e) => {
        const value = e.target.value;
        setSelectedDiagnosticRequestId("");
        if (value === "__manual__") {
            setManualPatient(true);
            setPatientLookupStatus("");

            setForm((prev) => ({
                ...prev,
                patientName: "",
                patientId: "",
                age: "",
                email: "",
                phone: "",
                gender: "",
                address: ""
            }));

            return;
        }

        setManualPatient(false);

        if (!value) {
            setPatientLookupStatus("");

            setForm((prev) => ({
                ...prev,
                patientName: "",
                patientId: "",
                age: "",
                email: "",
                phone: "",
                gender: "",
                address: ""
            }));

            return;
        }

        const patient = patients.find(
            (item) =>
                getPatientId(item).toLowerCase() ===
                value.trim().toLowerCase()
        );

        if (!patient) {
            setPatientLookupStatus("notFound");

            setForm((prev) => ({
                ...prev,
                patientName: "",
                patientId: value,
                age: "",
                email: "",
                phone: "",
                gender: "",
                address: ""
            }));

            return;
        }

        setForm((prev) => ({
            ...prev,
            ...getPatientDetails(patient)
        }));

        setPatientLookupStatus("found");
    };

    // Reset invoice form
    const resetForm = () => {
        setForm({ ...emptyForm });
        setManualPatient(false);
        setPatientLookupStatus("");
        setSelectedDiagnosticRequestId("");
        setShowForm(false);
    };

    // Create invoice
    const handleSubmit = (e) => {
        e.preventDefault();

        const amount = Number(form.amount);
        const paidAmount = Number(form.paidAmount);

        if (!manualPatient && patientLookupStatus !== "found") {
            alert(
                "Patient Not Found. Please enter a valid registered Patient ID."
            );
            return;
        }

        if (
            !form.patientName.trim() ||
            !form.patientId.trim() ||
            !form.serviceName.trim() ||
            !Number.isFinite(amount) ||
            amount <= 0 ||
            !Number.isFinite(paidAmount) ||
            paidAmount < 0 ||
            paidAmount > amount
        ) {
            alert("Please enter valid billing details.");
            return;
        }

        const currentData = getData(BILLING_KEY, []);
        const currentBills = Array.isArray(currentData) ? currentData : [];

        const status = getStatus(amount, paidAmount);
        const now = new Date().toISOString();

        const newBill = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            billNumber: generateBillNumber(),
            diagnosticRequestId: selectedDiagnosticRequestId || "",
            patientName: form.patientName.trim(),
            patientId: form.patientId.trim(),
            age: form.age,
            email: form.email,
            phone: form.phone,
            gender: form.gender,
            address: form.address,

            department,
            serviceName: form.serviceName.trim(),

            amount,
            totalAmount: amount,
            paidAmount,
            pendingAmount: amount - paidAmount,

            paymentMethod: paidAmount > 0
                ? form.paymentMethod
                : "",

            paymentStatus: status,
            status,

            paymentHistory: paidAmount > 0
                ? [{
                    id: `PAY-${Date.now()}`,
                    amount: paidAmount,
                    paymentMethod: form.paymentMethod,
                    date: now,
                    status: "Completed"
                }]
                : [],

            date: now.slice(0, 10),
            createdAt: now
        };

        const updatedBills = [newBill, ...currentBills];

        if (!saveData(BILLING_KEY, updatedBills)) {
            alert("Unable to save invoice. Please try again.");
            return;
        }
        markDiagnosticRequestBilled(
            selectedDiagnosticRequestId,
            newBill.id
        );
        setBills(updatedBills);
        resetForm();

        window.dispatchEvent(new Event("billing-data-updated"));

        alert("Invoice created successfully.");
    };

    // Open payment form
    const openPaymentForm = (bill) => {
        const total = getBillTotal(bill);
        const paid = getBillPaid(bill);
        const balance = Math.max(0, total - paid);

        if (balance <= 0) {
            alert("This invoice is already fully paid.");
            return;
        }

        setSelectedBill(bill);

        setPaymentForm({
            amount: String(balance),
            paymentMethod: "Cash"
        });

        setShowPaymentForm(true);
    };

    // Close payment form
    const closePaymentForm = () => {
        setShowPaymentForm(false);
        setSelectedBill(null);
        setPaymentForm({ ...emptyPaymentForm });
    };

    // Collect payment
    const handleCollectPayment = (e) => {
        e.preventDefault();

        if (!selectedBill) return;

        const paymentAmount = Number(paymentForm.amount);

        const currentData = getData(BILLING_KEY, []);
        const currentBills = Array.isArray(currentData) ? currentData : [];

        const billIndex = currentBills.findIndex(
            (bill) => String(bill?.id) === String(selectedBill.id)
        );

        if (billIndex === -1) {
            alert("Invoice not found. Please refresh and try again.");
            closePaymentForm();
            return;
        }

        const currentBill = currentBills[billIndex];

        const total = getBillTotal(currentBill);
        const previousPaid = getBillPaid(currentBill);
        const balance = Math.max(0, total - previousPaid);

        if (
            !Number.isFinite(paymentAmount) ||
            paymentAmount <= 0 ||
            paymentAmount > balance
        ) {
            alert(
                `Enter a valid amount. Remaining balance: ${formatCurrency(balance)}`
            );
            return;
        }

        const newPaid = previousPaid + paymentAmount;
        const newBalance = Math.max(0, total - newPaid);
        const newStatus = getStatus(total, newPaid);

        const now = new Date().toISOString();

        const paymentRecord = {
            id: `PAY-${Date.now()}`,
            amount: paymentAmount,
            paymentMethod: paymentForm.paymentMethod,
            date: now,
            status: "Completed"
        };

        const updatedBill = {
            ...currentBill,

            amount: total,
            totalAmount: total,

            paidAmount: newPaid,
            pendingAmount: newBalance,

            paymentMethod: paymentForm.paymentMethod,
            paymentStatus: newStatus,
            status: newStatus,

            paymentHistory: [
                ...(Array.isArray(currentBill.paymentHistory)
                    ? currentBill.paymentHistory
                    : []),
                paymentRecord
            ],

            updatedAt: now
        };

        const updatedBills = [...currentBills];
        updatedBills[billIndex] = updatedBill;

        if (!saveData(BILLING_KEY, updatedBills)) {
            alert("Payment could not be saved. Please try again.");
            return;
        }

        setBills(updatedBills);
        closePaymentForm();

        window.dispatchEvent(new Event("billing-data-updated"));

        alert(
            `Payment collected successfully!\n\n` +
            `Invoice: ${updatedBill.billNumber}\n` +
            `Paid: ${formatCurrency(paymentAmount)}\n` +
            `Total paid: ${formatCurrency(newPaid)}\n` +
            `Balance: ${formatCurrency(newBalance)}\n` +
            `Status: ${newStatus}`
        );
    };

    // Delete invoice
    const handleDelete = (id) => {
        if (!window.confirm("Are you sure you want to delete this invoice?")) {
            return;
        }

        const currentData = getData(BILLING_KEY, []);
        const currentBills = Array.isArray(currentData) ? currentData : [];

        const updatedBills = currentBills.filter(
            (bill) => String(bill?.id) !== String(id)
        );

        if (!saveData(BILLING_KEY, updatedBills)) {
            alert("Unable to delete this invoice.");
            return;
        }

        setBills(updatedBills);

        if (viewedBill && String(viewedBill.id) === String(id)) {
            setViewedBill(null);
        }

        window.dispatchEvent(new Event("billing-data-updated"));
    };

    // Open separate Invoice Details page
    const showBillDetails = (bill) => {
        setViewedBill(bill);
    };

    // ==================================================
    // SEPARATE INVOICE DETAILS PAGE
    // ==================================================

    if (viewedBill) {
        const total = getBillTotal(viewedBill);
        const paid = getBillPaid(viewedBill);
        const balance = Math.max(0, total - paid);
        const status = getStatus(total, paid);

        return (
            <div className="opd-billing-page">

                <div className="opd-page-heading">
                    <div>
                        <h1>Invoice Details</h1>
                        <p>
                            View complete patient and billing information.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="opd-create-invoice-btn"
                        onClick={() => setViewedBill(null)}
                    >
                        <ArrowLeft size={17} />
                        Back to Billing
                    </button>
                </div>

                <div className="opd-content-card opd-invoice-details-page">

                    <div className="opd-card-heading">
                        <div>
                            <h2>Invoice Information</h2>
                            <p>
                                Invoice Number: {viewedBill.billNumber || "N/A"}
                            </p>
                        </div>

                        <Receipt size={25} />
                    </div>

                    <div className="opd-detail-section">
                        <h3>Patient Information</h3>

                        <div className="opd-detail-grid">

                            <div>
                                <span>Patient Name</span>
                                <strong>{viewedBill.patientName || "N/A"}</strong>
                            </div>

                            <div>
                                <span>Patient ID</span>
                                <strong>{viewedBill.patientId || "N/A"}</strong>
                            </div>

                            <div>
                                <span>Age</span>
                                <strong>{viewedBill.age || "N/A"}</strong>
                            </div>

                            <div>
                                <span>Email ID</span>
                                <strong>{viewedBill.email || "N/A"}</strong>
                            </div>

                            <div>
                                <span>Phone Number</span>
                                <strong>{viewedBill.phone || "N/A"}</strong>
                            </div>

                            <div>
                                <span>Gender</span>
                                <strong>{viewedBill.gender || "N/A"}</strong>
                            </div>

                            <div className="opd-detail-full">
                                <span>Address</span>
                                <strong>{viewedBill.address || "N/A"}</strong>
                            </div>

                        </div>
                    </div>

                    <div className="opd-detail-section">
                        <h3>Billing Information</h3>

                        <div className="opd-detail-grid">

                            <div>
                                <span>Department</span>
                                <strong>{viewedBill.department || "N/A"}</strong>
                            </div>

                            <div>
                                <span>Service Name</span>
                                <strong>{viewedBill.serviceName || "N/A"}</strong>
                            </div>

                            <div>
                                <span>Invoice Date</span>
                                <strong>{viewedBill.date || "N/A"}</strong>
                            </div>

                            <div>
                                <span>Payment Method</span>
                                <strong>{viewedBill.paymentMethod || "N/A"}</strong>
                            </div>

                            <div>
                                <span>Total Amount</span>
                                <strong>{formatCurrency(total)}</strong>
                            </div>

                            <div>
                                <span>Paid Amount</span>
                                <strong>{formatCurrency(paid)}</strong>
                            </div>

                            <div>
                                <span>Balance Amount</span>
                                <strong>{formatCurrency(balance)}</strong>
                            </div>

                            <div>
                                <span>Payment Status</span>
                                <strong className={`opd-invoice-status ${status.toLowerCase()}`}>
                                    {status}
                                </strong>
                            </div>

                        </div>
                    </div>

                    {Array.isArray(viewedBill.paymentHistory) &&
                        viewedBill.paymentHistory.length > 0 && (
                            <div className="opd-detail-section">

                                <h3>Payment History</h3>

                                <div className="opd-invoice-table-wrap">
                                    <table className="opd-invoice-table">

                                        <thead>
                                            <tr>
                                                <th>Payment ID</th>
                                                <th>Amount</th>
                                                <th>Payment Method</th>
                                                <th>Date</th>
                                                <th>Status</th>
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {viewedBill.paymentHistory.map((payment, index) => (
                                                <tr key={payment.id || index}>
                                                    <td>{payment.id || "N/A"}</td>

                                                    <td>
                                                        {formatCurrency(getNumber(payment.amount))}
                                                    </td>

                                                    <td>
                                                        {payment.paymentMethod || "N/A"}
                                                    </td>

                                                    <td>
                                                        {payment.date
                                                            ? new Date(payment.date).toLocaleDateString("en-IN")
                                                            : "N/A"}
                                                    </td>

                                                    <td>{payment.status || "N/A"}</td>
                                                </tr>
                                            ))}
                                        </tbody>

                                    </table>
                                </div>
                            </div>
                        )}

                    <div className="opd-form-actions">

                        <button
                            type="button"
                            className="opd-cancel-btn"
                            onClick={() => setViewedBill(null)}
                        >
                            Back to Invoices
                        </button>

                        {balance > 0 && (
                            <button
                                type="button"
                                className="opd-create-invoice-btn"
                                onClick={() => {
                                    const bill = viewedBill;
                                    setViewedBill(null);
                                    openPaymentForm(bill);
                                }}
                            >
                                <CreditCard size={17} />
                                Collect Payment
                            </button>
                        )}

                    </div>

                </div>
            </div>
        );
    }

    // ==================================================
    // MAIN BILLING PAGE
    // ==================================================

    return (
        <div className="opd-billing-page">

            {/* PAGE HEADING */}

            <div className="opd-page-heading">

                <div>
                    <h1>{title || `${department} Billing`}</h1>

                    <p>
                        {description ||
                            `Manage ${department} invoices and payments.`}
                    </p>
                </div>

                <button
                    type="button"
                    className="opd-create-invoice-btn"
                    onClick={() => setShowForm((value) => !value)}
                >
                    {showForm ? <X size={17} /> : <Plus size={17} />}
                    {showForm ? "Close Form" : "Create Invoice"}
                </button>

            </div>

            {/* SUMMARY CARDS */}

            <div className="opd-summary-grid">

                <div className="opd-summary-card">
                    <div className="opd-summary-top">
                        <span>Total Revenue</span>
                        <Wallet size={19} />
                    </div>

                    <h2>{formatCurrency(totalPaid)}</h2>
                    <p>From collected payments</p>
                </div>

                <div className="opd-summary-card">
                    <div className="opd-summary-top">
                        <span>Pending Payments</span>
                        <Clock size={19} />
                    </div>

                    <h2>{formatCurrency(pendingAmount)}</h2>
                    <p>Awaiting payment</p>
                </div>

                <div className="opd-summary-card">
                    <div className="opd-summary-top">
                        <span>Outstanding Amount</span>
                        <Receipt size={19} />
                    </div>

                    <h2 className="opd-outstanding-value">
                        {formatCurrency(pendingAmount)}
                    </h2>

                    <p>Remaining balance</p>
                </div>

                <div className="opd-summary-card">
                    <div className="opd-summary-top">
                        <span>Total Invoices</span>
                        <FileText size={19} />
                    </div>

                    <h2>{departmentBills.length}</h2>
                    <p>Invoices generated</p>
                </div>

            </div>

            {/* TABS */}

            <div className="opd-tabs">
                {["Invoices", "Payments", "Reports"].map((tab) => (
                    <button
                        type="button"
                        key={tab}
                        className={activeTab === tab ? "active" : ""}
                        onClick={() => setActiveTab(tab)}
                    >
                        {tab}
                    </button>
                ))}
            </div>

            {/* CREATE INVOICE FORM */}

            {showForm && (
                <div className="opd-content-card opd-create-form-card">

                    <div className="opd-card-heading">
                        <div>
                            <h2>Create New Invoice</h2>
                            <p>
                                Select a registered patient or enter patient
                                details manually.
                            </p>
                        </div>

                        <Receipt size={22} />
                    </div>

                    <form onSubmit={handleSubmit}>

                        <div className="opd-invoice-form-grid">
                            {/* DOCTOR REQUESTED LAB / RADIOLOGY TEST */}

                            {(normalizedDepartment === "radiology" ||
                                normalizedDepartment === "laboratory" ||
                                normalizedDepartment === "lab") && (
                                    <div className="opd-field">
                                        <label>
                                            Doctor Requested {department} Test / Scan
                                        </label>

                                        <select
                                            value={selectedDiagnosticRequestId}
                                            onChange={handleDiagnosticRequestSelect}
                                        >
                                            <option value="">
                                                Select Doctor Requested Test / Scan
                                            </option>

                                            {availableDiagnosticRequests.map((request) => (
                                                <option
                                                    key={request.requestId}
                                                    value={request.requestId}
                                                >
                                                    {request.patientName} - {request.patientId} - {request.serviceName}
                                                </option>
                                            ))}
                                        </select>

                                        {availableDiagnosticRequests.length === 0 && (
                                            <small>
                                                No unbilled Doctor requests available.
                                            </small>
                                        )}
                                    </div>
                                )}
                            {/* REGISTERED PATIENT */}

                            <div className="opd-field">
                                <label>Select Registered Patient</label>

                                <select
                                    value={
                                        manualPatient
                                            ? "__manual__"
                                            : patients.some(
                                                (patient) =>
                                                    getPatientId(patient).toLowerCase() ===
                                                    String(form.patientId).toLowerCase()
                                            )
                                                ? form.patientId
                                                : ""
                                    }
                                    onChange={handlePatientSelect}
                                >
                                    <option value="">Select Patient</option>

                                    {patients.map((patient, index) => {
                                        const patientId = getPatientId(patient);
                                        const patientName = getPatientName(patient);

                                        if (!patientId || !patientName) return null;

                                        return (
                                            <option
                                                key={`${patientId}-${index}`}
                                                value={patientId}
                                            >
                                                {patientName} ({patientId})
                                            </option>
                                        );
                                    })}

                                    <option value="__manual__">
                                        Enter Patient Manually
                                    </option>
                                </select>
                            </div>

                            {/* PATIENT NAME */}

                            <div className="opd-field">
                                <label>Patient Name *</label>

                                <input
                                    type="text"
                                    name="patientName"
                                    value={form.patientName}
                                    onChange={handleChange}
                                    placeholder="Enter patient name"
                                    readOnly={!manualPatient}
                                    required
                                />
                            </div>

                            {/* PATIENT ID */}

                            <div className="opd-field">
                                <label>Patient ID *</label>

                                <input
                                    type="text"
                                    name="patientId"
                                    value={form.patientId}
                                    onChange={handleChange}
                                    placeholder="Enter Patient ID"
                                    required
                                />

                                {patientLookupStatus === "found" && (
                                    <small className="patient-lookup-success">
                                        Patient details fetched successfully.
                                    </small>
                                )}

                                {patientLookupStatus === "notFound" && (
                                    <small className="patient-lookup-error">
                                        Patient Not Found
                                    </small>
                                )}
                            </div>

                            {/* AGE */}

                            <div className="opd-field">
                                <label>Age</label>

                                <input
                                    type="text"
                                    name="age"
                                    value={form.age}
                                    onChange={handleChange}
                                    readOnly={!manualPatient}
                                    placeholder="Age"
                                />
                            </div>

                            {/* EMAIL */}

                            <div className="opd-field">
                                <label>Email ID</label>

                                <input
                                    type="email"
                                    name="email"
                                    value={form.email}
                                    onChange={handleChange}
                                    readOnly={!manualPatient}
                                    placeholder="Email ID"
                                />
                            </div>

                            {/* PHONE */}

                            <div className="opd-field">
                                <label>Phone Number</label>

                                <input
                                    type="tel"
                                    name="phone"
                                    value={form.phone}
                                    onChange={handleChange}
                                    readOnly={!manualPatient}
                                    placeholder="Phone Number"
                                />
                            </div>

                            {/* GENDER */}

                            <div className="opd-field">
                                <label>Gender</label>

                                <input
                                    type="text"
                                    name="gender"
                                    value={form.gender}
                                    onChange={handleChange}
                                    readOnly={!manualPatient}
                                    placeholder="Gender"
                                />
                            </div>

                            {/* ADDRESS */}


                            <div className="opd-form-group">
                                <label htmlFor="patientAddress">Address</label>

                                <textarea
                                    id="patientAddress"
                                    className="opd-address-box"
                                    name="address"
                                    value={form.address}
                                    onChange={handleChange}
                                    placeholder="Enter patient address"
                                    rows={3}
                                />
                            </div>


                            {/* SERVICE */}

                            <div className="opd-field">
                                <label>Service Name *</label>

                                <input
                                    type="text"
                                    name="serviceName"
                                    value={form.serviceName}
                                    onChange={handleChange}
                                    placeholder={`Enter ${department} service`}
                                    readOnly={Boolean(selectedDiagnosticRequestId)}
                                    required
                                />
                            </div>

                            {/* TOTAL AMOUNT */}

                            <div className="opd-field">
                                <label>Total Amount (₹) *</label>

                                <input
                                    type="number"
                                    name="amount"
                                    min="0.01"
                                    step="0.01"
                                    value={form.amount}
                                    onChange={handleChange}
                                    placeholder="Enter total amount"
                                    required
                                />
                            </div>

                            {/* PAID AMOUNT */}

                            <div className="opd-field">
                                <label>Paid Amount (₹)</label>

                                <input
                                    type="number"
                                    name="paidAmount"
                                    min="0"
                                    max={form.amount || undefined}
                                    step="0.01"
                                    value={form.paidAmount}
                                    onChange={handleChange}
                                    required
                                />
                            </div>

                            {/* PAYMENT METHOD */}

                            <div className="opd-field">
                                <label>Payment Method</label>

                                <select
                                    name="paymentMethod"
                                    value={form.paymentMethod}
                                    onChange={handleChange}
                                    disabled={Number(form.paidAmount) <= 0}
                                >
                                    <option value="Cash">Cash</option>
                                    <option value="UPI">UPI</option>
                                    <option value="Credit Card">Credit Card</option>
                                    <option value="Debit Card">Debit Card</option>
                                    <option value="Net Banking">Net Banking</option>
                                    <option value="Cheque">Cheque</option>
                                </select>
                            </div>

                        </div>

                        <div className="opd-form-actions">

                            <button
                                type="button"
                                className="opd-cancel-btn"
                                onClick={resetForm}
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                className="opd-create-invoice-btn"
                            >
                                <Plus size={17} />
                                Create Invoice
                            </button>

                        </div>

                    </form>
                </div>
            )}

            {/* PAYMENT COLLECTION FORM */}

            {showPaymentForm && selectedBill && (
                <div className="opd-payment-modal-overlay">

                    <div className="opd-payment-modal">

                        <div className="opd-card-heading">

                            <div>
                                <h2>Collect Patient Payment</h2>
                                <p>Invoice: {selectedBill.billNumber}</p>
                            </div>

                            <button
                                type="button"
                                onClick={closePaymentForm}
                                aria-label="Close payment form"
                            >
                                <X size={20} />
                            </button>

                        </div>

                        <div className="opd-payment-details">

                            <p>
                                Patient
                                <strong>{selectedBill.patientName}</strong>
                            </p>

                            <p>
                                Patient ID
                                <strong>{selectedBill.patientId}</strong>
                            </p>

                            <p>
                                Service
                                <strong>{selectedBill.serviceName}</strong>
                            </p>

                            <p>
                                Total Amount
                                <strong>
                                    {formatCurrency(getBillTotal(selectedBill))}
                                </strong>
                            </p>

                            <p>
                                Already Paid
                                <strong>
                                    {formatCurrency(getBillPaid(selectedBill))}
                                </strong>
                            </p>

                            <p>
                                Balance
                                <strong>
                                    {formatCurrency(
                                        getBillTotal(selectedBill) -
                                        getBillPaid(selectedBill)
                                    )}
                                </strong>
                            </p>

                        </div>

                        <form onSubmit={handleCollectPayment}>

                            <div className="opd-field">
                                <label>Payment Amount (₹) *</label>

                                <input
                                    type="number"
                                    min="0.01"
                                    max={
                                        getBillTotal(selectedBill) -
                                        getBillPaid(selectedBill)
                                    }
                                    step="0.01"
                                    value={paymentForm.amount}
                                    onChange={(e) =>
                                        setPaymentForm((prev) => ({
                                            ...prev,
                                            amount: e.target.value
                                        }))
                                    }
                                    required
                                />
                            </div>

                            <div className="opd-field">
                                <label>Payment Method *</label>

                                <select
                                    value={paymentForm.paymentMethod}
                                    onChange={(e) =>
                                        setPaymentForm((prev) => ({
                                            ...prev,
                                            paymentMethod: e.target.value
                                        }))
                                    }
                                >
                                    <option value="Cash">Cash</option>
                                    <option value="UPI">UPI</option>
                                    <option value="Credit Card">Credit Card</option>
                                    <option value="Debit Card">Debit Card</option>
                                    <option value="Net Banking">Net Banking</option>
                                    <option value="Cheque">Cheque</option>
                                </select>
                            </div>

                            <div className="opd-form-actions">

                                <button
                                    type="button"
                                    className="opd-cancel-btn"
                                    onClick={closePaymentForm}
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    className="opd-create-invoice-btn"
                                >
                                    <CreditCard size={17} />
                                    Collect Payment
                                </button>

                            </div>

                        </form>

                    </div>
                </div>
            )}

            {/* REPORTS TAB */}

            {activeTab === "Reports" ? (

                <div className="opd-content-card">

                    <div className="opd-card-heading">
                        <div>
                            <h2>{department} Billing Summary</h2>
                            <p>
                                Summary calculated from current billing records.
                            </p>
                        </div>
                    </div>

                    <div className="opd-report-grid">

                        <div>
                            <span>Total Invoices</span>
                            <strong>{departmentBills.length}</strong>
                        </div>

                        <div>
                            <span>Total Billed</span>
                            <strong>{formatCurrency(totalAmount)}</strong>
                        </div>

                        <div>
                            <span>Collected</span>
                            <strong>{formatCurrency(totalPaid)}</strong>
                        </div>

                        <div>
                            <span>Outstanding</span>
                            <strong>{formatCurrency(pendingAmount)}</strong>
                        </div>

                    </div>
                </div>

            ) : (

                /* INVOICE AND PAYMENT TABLE */

                <div className="opd-content-card">

                    <div className="opd-card-heading opd-invoice-toolbar">

                        <div>
                            <h2>
                                {activeTab === "Payments"
                                    ? "Payment Records"
                                    : "Invoice Management"}
                            </h2>

                            <p>
                                {activeTab === "Payments"
                                    ? "Invoices with recorded payments."
                                    : "View and manage all patient invoices."}
                            </p>
                        </div>

                        <div className="opd-table-tools">

                            <div className="opd-search">
                                <Search size={17} />

                                <input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Search invoices..."
                                />
                            </div>

                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                                className="opd-status-filter"
                            >
                                <option value="All">All Status</option>
                                <option value="Paid">Paid</option>
                                <option value="Partial">Partial</option>
                                <option value="Pending">Pending</option>
                            </select>

                        </div>
                    </div>

                    <div className="opd-invoice-table-wrap">

                        <table className="opd-invoice-table">

                            <thead>
                                <tr>
                                    <th>Invoice ID</th>
                                    <th>Patient</th>
                                    <th>Amount</th>
                                    <th>Status</th>
                                    <th>Date</th>
                                    <th>Services</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>

                            <tbody>

                                {filteredBills.length > 0 ? (

                                    filteredBills.map((bill, index) => {

                                        const total = getBillTotal(bill);
                                        const paid = getBillPaid(bill);
                                        const balance = Math.max(0, total - paid);
                                        const status = getStatus(total, paid);

                                        return (
                                            <tr key={bill?.id || index}>

                                                <td>
                                                    <strong>
                                                        {bill?.billNumber || "N/A"}
                                                    </strong>
                                                </td>

                                                <td>
                                                    <div className="opd-table-patient">
                                                        <strong>
                                                            {bill?.patientName || "Unknown Patient"}
                                                        </strong>

                                                        <span>
                                                            {bill?.patientId || "N/A"}
                                                        </span>
                                                    </div>
                                                </td>

                                                <td>
                                                    <strong>
                                                        {formatCurrency(total)}
                                                    </strong>

                                                    {paid > 0 && (
                                                        <small className="opd-paid-note">
                                                            Paid: {formatCurrency(paid)}
                                                        </small>
                                                    )}
                                                </td>

                                                <td>
                                                    <span
                                                        className={`opd-invoice-status ${status.toLowerCase()}`}
                                                    >
                                                        {status}
                                                    </span>
                                                </td>

                                                <td>{bill?.date || "N/A"}</td>

                                                <td className="opd-service-cell">
                                                    {bill?.serviceName || "N/A"}
                                                </td>

                                                <td>
                                                    <div className="opd-table-actions">

                                                        {/* VIEW DETAILS PAGE */}

                                                        <button
                                                            type="button"
                                                            title="View invoice details"
                                                            onClick={() => showBillDetails(bill)}
                                                        >
                                                            <Eye size={16} />
                                                        </button>

                                                        {/* COLLECT PAYMENT */}

                                                        <button
                                                            type="button"
                                                            title={
                                                                balance > 0
                                                                    ? "Collect payment"
                                                                    : "Fully paid"
                                                            }
                                                            onClick={() => openPaymentForm(bill)}
                                                            disabled={balance <= 0}
                                                        >
                                                            <CreditCard size={16} />
                                                        </button>

                                                        {/* DELETE */}

                                                        <button
                                                            type="button"
                                                            className="opd-delete-action"
                                                            title="Delete invoice"
                                                            onClick={() => handleDelete(bill.id)}
                                                        >
                                                            <Trash2 size={16} />
                                                        </button>

                                                    </div>
                                                </td>

                                            </tr>
                                        );
                                    })

                                ) : (

                                    <tr>
                                        <td colSpan="7">

                                            <div className="opd-no-records">
                                                <FileText size={30} />

                                                <strong>No invoices found</strong>

                                                <span>
                                                    Create an invoice to see it listed here.
                                                </span>
                                            </div>

                                        </td>
                                    </tr>

                                )}

                            </tbody>

                        </table>

                    </div>
                </div>
            )}

        </div>
    );
}
