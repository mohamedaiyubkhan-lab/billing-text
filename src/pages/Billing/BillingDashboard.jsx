
import React, { useEffect, useMemo, useState } from "react";

import {
    Wallet,
    Receipt,
    Clock,
    CheckCircle,
    Plus,
    ArrowUpRight,
    ArrowRight,
    Building2,
    Activity,
    FileText,
    CreditCard,
    Stethoscope,
    FlaskConical,
    ScanLine,
    Pill,
    RefreshCw,
    Eye,
    Trash2,
    X,
    CalendarDays
} from "lucide-react";

import StatCard from "../../components/StatCard";

import {
    getData,
    saveData,
    BILLING_KEY
} from "../../utils/storage";

import "../../styles/BillingDashboard.css";

// ==================================================
// STORAGE KEYS
// ==================================================

const STORAGE_KEYS = {
    lab: ["doctorMedicalRecords"],
    radiology: [
        "radiologyReportEntries",
        "radiologyDoctorRequests"
    ],
    pharmacy: [
        "pharmacySales"
    ]
};

// ==================================================
// SAFE STORAGE
// ==================================================

const safeRead = (key) => {
    try {
        const data = getData(key, []);
        return Array.isArray(data) ? data : [];
    } catch (error) {
        console.error(`Unable to read ${key}:`, error);
        return [];
    }
};

// ==================================================
// NUMBER HELPERS
// ==================================================

const getNumber = (...values) => {
    for (const value of values) {
        if (
            value === undefined ||
            value === null ||
            value === ""
        ) {
            continue;
        }

        const number = Number(value);

        if (Number.isFinite(number) && number >= 0) {
            return number;
        }
    }

    return 0;
};

const getAmount = (item) => {
    return getNumber(
        item?.totalAmount,
        item?.grandTotal,
        item?.total,
        item?.billAmount,
        item?.amount,
        item?.netAmount,
        item?.price
    );
};

// ==================================================
// DEPARTMENT HELPERS
// ==================================================

const normalizeDepartment = (value) => {
    const department = String(value || "").toLowerCase();

    if (department.includes("lab")) {
        return "Laboratory";
    }

    if (
        department.includes("radio") ||
        department.includes("scan")
    ) {
        return "Radiology";
    }

    if (
        department.includes("pharm") ||
        department.includes("medicine")
    ) {
        return "Pharmacy";
    }

    if (
        department.includes("opd") ||
        department.includes("consult")
    ) {
        return "OPD";
    }

    return value || "Other";
};

// ==================================================
// PATIENT HELPERS
// ==================================================

const getPatientName = (item) => {
    return (
        item?.patientName ||
        item?.customer ||
        item?.name ||
        item?.customerName ||
        item?.patient?.name ||
        item?.patientDetails?.patientName ||
        ""
    );
};

const getPatientId = (item) => {
    return (
        item?.patientId ||
        item?.patientID ||
        item?.uhid ||
        item?.patient?.patientId ||
        item?.patientDetails?.patientId ||
        ""
    );
};

const getPhone = (item) => {
    return (
        item?.phone ||
        item?.patientPhone ||
        item?.mobile ||
        item?.phoneNumber ||
        item?.patient?.phone ||
        ""
    );
};

// ==================================================
// MEDICINE DETAILS
// ==================================================

const getMedicineDetails = (item) => {
    if (Array.isArray(item?.items) && item.items.length > 0) {
        return item.items
            .map((medicine) => {
                const name =
                    medicine?.name ||
                    medicine?.medicineName ||
                    "Medicine";

                const quantity = getNumber(
                    medicine?.quantity,
                    medicine?.qty
                );

                return quantity > 0
                    ? `${name} × ${quantity}`
                    : name;
            })
            .join(", ");
    }

    return (
        item?.serviceName ||
        item?.testName ||
        item?.scanName ||
        item?.medicineName ||
        item?.description ||
        item?.name ||
        "Department Service"
    );
};

// ==================================================
// PAYMENT STATUS
// ==================================================

const getPaidAmount = (item, amount, department) => {
    const status = String(
        item?.paymentStatus ||
        item?.status ||
        ""
    ).toLowerCase();

    if (
        ["paid", "completed", "success"].includes(status)
    ) {
        return amount;
    }

    if (
        ["unpaid", "pending", "failed", "cancelled"].includes(status)
    ) {
        return Math.min(
            getNumber(
                item?.paidAmount,
                item?.amountPaid,
                item?.paid
            ),
            amount
        );
    }

    // Pharmacy sale records are created after payment
    // has been completed in the Pharmacy Sales page.
    if (
        department === "Pharmacy" &&
        item?.paymentMethod &&
        amount > 0
    ) {
        return amount;
    }

    return Math.min(
        getNumber(
            item?.paidAmount,
            item?.amountPaid,
            item?.paid
        ),
        amount
    );
};

// ==================================================
// NORMALIZE BILL
// ==================================================

const normalizeBill = (
    item,
    department,
    index,
    sourceType
) => {
    const normalizedDepartment = normalizeDepartment(
        item?.department || department
    );

    const amount = getAmount(item);

    const paidAmount = getPaidAmount(
        item,
        amount,
        normalizedDepartment
    );

    const pendingAmount = Math.max(
        0,
        amount - paidAmount
    );

    let status = "Unpaid";

    if (amount > 0 && paidAmount >= amount) {
        status = "Paid";
    } else if (paidAmount > 0) {
        status = "Partial";
    }

    const invoiceId =
        item?.billId ||
        item?.invoiceNo ||
        item?.invoiceId ||
        item?.billNumber ||
        item?.id ||
        `${normalizedDepartment}-${index}`;

    const date =
        item?.date ||
        item?.billDate ||
        item?.createdAt ||
        item?.saleDate ||
        item?.recordDate ||
        "";

    return {
        ...item,

        id: String(
            item?.id ||
            item?.billId ||
            item?.invoiceNo ||
            invoiceId
        ),

        billId: String(invoiceId),

        patientId: getPatientId(item),

        patientName: getPatientName(item),

        phone: getPhone(item),

        department: normalizedDepartment,

        serviceName: getMedicineDetails(item),

        amount,

        totalAmount: amount,

        paidAmount,

        pendingAmount,

        paymentMethod:
            item?.paymentMethod || "N/A",

        date,

        status,

        sourceType,

        originalId:
            item?.id ||
            item?.billId ||
            item?.invoiceNo ||
            item?.invoiceId ||
            item?.billNumber ||
            ""
    };
};

// ==================================================
// DUPLICATE CHECK
// ==================================================

const getBillIdentity = (bill) => {
    const invoice = String(
        bill?.billId ||
        bill?.invoiceNo ||
        bill?.invoiceId ||
        bill?.id ||
        ""
    ).trim().toLowerCase();

    if (invoice) {
        return `${bill.department}-${invoice}`;
    }

    const patient = String(
        bill?.patientId ||
        bill?.patientName ||
        ""
    ).trim().toLowerCase();

    const date = String(
        bill?.createdAt ||
        bill?.date ||
        bill?.saleDate ||
        ""
    );

    const amount = getAmount(bill);

    return `${bill.department}-${patient}-${date}-${amount}`;
};

// ==================================================
// GET ALL BILLING RECORDS
// ==================================================

const getAllBills = () => {
    const centralRecords = safeRead(BILLING_KEY);

    const centralBills = centralRecords.map(
        (item, index) =>
            normalizeBill(
                item,
                item?.department || "Other",
                index,
                "central"
            )
    );

    const result = [...centralBills];

    const existingIdentities = new Set(
        centralBills.map(getBillIdentity)
    );

    const departmentSources = [
        {
            name: "Laboratory",
            keys: STORAGE_KEYS.lab
        },
        {
            name: "Radiology",
            keys: STORAGE_KEYS.radiology
        },
        {
            name: "Pharmacy",
            keys: STORAGE_KEYS.pharmacy
        }
    ];

    departmentSources.forEach(({ name, keys }) => {
        let index = 0;

        keys.forEach((key) => {
            safeRead(key).forEach((record) => {
                let records = [];

                // Laboratory records can contain multiple tests.
                if (
                    name === "Laboratory" &&
                    Array.isArray(record?.labRequests)
                ) {
                    records = record.labRequests.map((test) => ({
                        ...test,
                        patientName:
                            record.patientName ||
                            record.customer,
                        patientId: record.patientId,
                        phone: record.phone,
                        recordDate:
                            record.recordDate ||
                            record.createdAt
                    }));
                } else {
                    records = [record];
                }

                records.forEach((item) => {
                    const bill = normalizeBill(
                        item,
                        name,
                        index++,
                        "department"
                    );

                    // Do not show unpriced records.
                    if (bill.amount <= 0) return;

                    const identity = getBillIdentity(bill);

                    // Prevent central/department duplicates.
                    if (existingIdentities.has(identity)) {
                        return;
                    }

                    existingIdentities.add(identity);
                    result.push(bill);
                });
            });
        });
    });

    return result;
};

// ==================================================
// CURRENCY
// ==================================================

const formatCurrency = (value) =>
    new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2
    }).format(Number(value) || 0);

// ==================================================
// DATE HELPERS
// ==================================================

const normalizeBillDate = (value) => {
    if (!value) return "";

    const text = String(value).trim();

    // YYYY-MM-DD or ISO date-time
    const isoMatch = text.match(/^(\d{4}-\d{2}-\d{2})/);

    if (isoMatch) {
        return isoMatch[1];
    }

    // DD/MM/YYYY
    const slashMatch = text.match(
        /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/
    );

    if (slashMatch) {
        const [, day, month, year] = slashMatch;

        return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
    }

    // DD-MM-YYYY or DD.MM.YYYY
    const localMatch = text.match(
        /^(\d{1,2})[-.](\d{1,2})[-.](\d{4})$/
    );

    if (localMatch) {
        const [, day, month, year] = localMatch;

        return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
    }

    const parsed = new Date(text);

    if (Number.isNaN(parsed.getTime())) {
        return "";
    }

    const year = parsed.getFullYear();
    const month = String(parsed.getMonth() + 1).padStart(2, "0");
    const day = String(parsed.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
};

const getBillDay = (value) => {
    const normalized = normalizeBillDate(value);

    if (!normalized) return "";

    const date = new Date(`${normalized}T00:00:00`);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleDateString("en-US", {
        weekday: "long"
    });
};

const formatBillDate = (value) => {
    const normalized = normalizeBillDate(value);

    if (!normalized) return "N/A";

    const [year, month, day] = normalized.split("-");

    return `${day}/${month}/${year}`;
};

// ==================================================
// SUMMARY
// ==================================================

const getSummary = (bills) => {
    const totalAmount = bills.reduce(
        (sum, bill) => sum + bill.amount,
        0
    );

    const totalRevenue = bills.reduce(
        (sum, bill) => sum + bill.paidAmount,
        0
    );

    const pendingAmount = bills.reduce(
        (sum, bill) => sum + bill.pendingAmount,
        0
    );

    return {
        totalAmount,
        totalRevenue,
        pendingAmount,

        totalBills: bills.length,

        paidBills: bills.filter(
            (bill) => bill.status === "Paid"
        ).length,

        pendingBills: bills.filter(
            (bill) => bill.pendingAmount > 0
        ).length,

        totalPatients: new Set(
            bills
                .map((bill) =>
                    bill.patientId || bill.patientName
                )
                .filter(Boolean)
        ).size
    };
};

// ==================================================
// MAIN COMPONENT
// ==================================================

export default function BillingDashboard({ onNavigate }) {
    const [bills, setBills] = useState(getAllBills);

    const [refreshing, setRefreshing] = useState(false);

    const [selectedBill, setSelectedBill] = useState(null);

    const [showViewModal, setShowViewModal] = useState(false);

    const [search, setSearch] = useState("");

    const [statusFilter, setStatusFilter] = useState("All");

    // ==================================================
    // DATE RANGE AND DAY FILTER STATES
    // ==================================================

    const [dateFrom, setDateFrom] = useState("");

    const [dateTo, setDateTo] = useState("");

    const [dayFilter, setDayFilter] = useState("All");

    // ==================================================
    // REFRESH
    // ==================================================

    const refreshData = () => {
        setBills(getAllBills());
    };

    useEffect(() => {
        const updateBills = () => {
            refreshData();
        };

        const events = [
            "hospital-data-updated",
            "billing-data-updated",
            "pharmacy-data-updated",
            "doctor-data-updated",
            "radiology-data-updated",
            "diagnostic-billing-requests-updated",
            "storage",
            "focus"
        ];

        events.forEach((eventName) => {
            window.addEventListener(
                eventName,
                updateBills
            );
        });

        return () => {
            events.forEach((eventName) => {
                window.removeEventListener(
                    eventName,
                    updateBills
                );
            });
        };
    }, []);

    const handleRefresh = () => {
        setRefreshing(true);
        refreshData();

        window.setTimeout(() => {
            setRefreshing(false);
        }, 500);
    };

    // ==================================================
    // VIEW BILL
    // ==================================================

    const handleViewBill = (bill) => {
        setSelectedBill(bill);
        setShowViewModal(true);
    };

    const closeViewModal = () => {
        setShowViewModal(false);
        setSelectedBill(null);
    };

    // ==================================================
    // DELETE BILL
    // ==================================================

    const handleDeleteBill = (bill) => {
        if (bill.sourceType !== "central") {
            alert(
                "This is a department source record. " +
                "Please manage it from its department page."
            );
            return;
        }

        const invoiceNumber =
            bill.billId || bill.id;

        const confirmed = window.confirm(
            `Are you sure you want to delete invoice ${invoiceNumber}?\n\n` +
            `Patient: ${bill.patientName || "N/A"}\n` +
            `Amount: ${formatCurrency(bill.amount)}\n\n` +
            "This action cannot be undone."
        );

        if (!confirmed) return;

        const currentBills = safeRead(BILLING_KEY);

        const updatedBills = currentBills.filter((item) => {
            const originalId =
                item?.id ||
                item?.billId ||
                item?.invoiceNo ||
                item?.invoiceId ||
                item?.billNumber;

            return (
                String(originalId) !==
                String(bill.originalId || bill.id)
            );
        });

        if (updatedBills.length === currentBills.length) {
            alert(
                "Invoice not found. Please refresh and try again."
            );

            refreshData();
            return;
        }

        try {
            saveData(BILLING_KEY, updatedBills);

            window.dispatchEvent(
                new Event("billing-data-updated")
            );

            setBills(getAllBills());

            if (
                selectedBill &&
                String(selectedBill.id) === String(bill.id)
            ) {
                closeViewModal();
            }

            alert("Invoice deleted successfully.");
        } catch (error) {
            console.error("Unable to delete invoice:", error);

            alert(
                "Unable to delete invoice. Please try again."
            );
        }
    };

    // ==================================================
    // DATE RANGE AND DAY FILTER
    // ==================================================

    const dateFilteredBills = useMemo(() => {
        return bills.filter((bill) => {
            const billDate = normalizeBillDate(bill.date);

            const filterIsActive =
                Boolean(dateFrom) ||
                Boolean(dateTo) ||
                dayFilter !== "All";

            // If filtering is active, ignore records
            // without a valid billing date.
            if (filterIsActive && !billDate) {
                return false;
            }

            // Inclusive date range.
            const matchesFrom =
                !dateFrom || billDate >= dateFrom;

            const matchesTo =
                !dateTo || billDate <= dateTo;

            // Weekday condition.
            const matchesDay =
                dayFilter === "All" ||
                getBillDay(billDate) === dayFilter;

            return (
                matchesFrom &&
                matchesTo &&
                matchesDay
            );
        });
    }, [
        bills,
        dateFrom,
        dateTo,
        dayFilter
    ]);

    // ==================================================
    // CLEAR DATE FILTERS
    // ==================================================

    const clearDateFilters = () => {
        setDateFrom("");
        setDateTo("");
        setDayFilter("All");
    };

    // ==================================================
    // SUMMARY - FILTERED RECORDS
    // ==================================================

    const summary = useMemo(
        () => getSummary(dateFilteredBills),
        [dateFilteredBills]
    );

    // ==================================================
    // DEPARTMENTS
    // ==================================================

    const departments = [
        {
            name: "OPD Billing",
            description: "Consultation and outpatient charges",
            icon: Stethoscope,
            color: "blue",
            page: "OPD Billing",
            department: "OPD"
        },
        {
            name: "Laboratory Billing",
            description: "Lab tests and diagnostic charges",
            icon: FlaskConical,
            color: "green",
            page: "Laboratory Billing",
            department: "Laboratory"
        },
        {
            name: "Radiology Billing",
            description: "Scanning and imaging charges",
            icon: ScanLine,
            color: "purple",
            page: "Radiology Billing",
            department: "Radiology"
        },
        {
            name: "Pharmacy Billing",
            description: "Medicines and pharmacy charges",
            icon: Pill,
            color: "orange",
            page: "Pharmacy Billing",
            department: "Pharmacy"
        }
    ];

    // ==================================================
    // DEPARTMENT TOTALS - FILTERED RECORDS
    // ==================================================

    const departmentTotals = useMemo(() => {
        return departments.map((department) => {
            const departmentBills = dateFilteredBills.filter(
                (bill) =>
                    bill.department === department.department
            );

            return {
                ...department,

                count: departmentBills.length,

                amount: departmentBills.reduce(
                    (sum, bill) => sum + bill.amount,
                    0
                ),

                collected: departmentBills.reduce(
                    (sum, bill) => sum + bill.paidAmount,
                    0
                )
            };
        });
    }, [dateFilteredBills]);

    // ==================================================
    // SEARCH AND STATUS FILTER
    // ==================================================

    const filteredBills = useMemo(() => {
        const searchText = search.trim().toLowerCase();

        return [...dateFilteredBills]
            .filter((bill) => {
                const matchesSearch = [
                    bill.billId,
                    bill.patientName,
                    bill.patientId,
                    bill.phone,
                    bill.department,
                    bill.serviceName
                ].some((value) =>
                    String(value || "")
                        .toLowerCase()
                        .includes(searchText)
                );

                const matchesStatus =
                    statusFilter === "All" ||
                    bill.status === statusFilter;

                return (
                    matchesSearch &&
                    matchesStatus
                );
            })
            .sort((a, b) => {
                return normalizeBillDate(b.date).localeCompare(
                    normalizeBillDate(a.date)
                );
            });
    }, [
        dateFilteredBills,
        search,
        statusFilter
    ]);

    const recentBills = filteredBills.slice(0, 5);

    // ==================================================
    // COLLECTION PERCENTAGE
    // ==================================================

    const paidPercentage =
        summary.totalAmount > 0
            ? Math.round(
                (summary.totalRevenue / summary.totalAmount) * 100
            )
            : 0;

    // ==================================================
    // RENDER
    // ==================================================

    return (
        <div className="billing-dashboard">

            {/* HEADER */}

            <div className="billing-header">
                <div>
                    <div className="billing-breadcrumb">
                        Hospital Management <span>/</span> Billing
                    </div>

                    <h1>Billing Dashboard</h1>

                    <p>
                        Monitor hospital revenue, manage patient bills
                        and track department payments.
                    </p>
                </div>

                <div className="billing-header-actions">
                    <button
                        type="button"
                        className="billing-refresh-btn"
                        onClick={handleRefresh}
                    >
                        <RefreshCw
                            size={17}
                            className={
                                refreshing ? "refresh-spin" : ""
                            }
                        />
                        Refresh
                    </button>

                    <button
                        type="button"
                        className="billing-create-btn"
                        onClick={() =>
                            onNavigate?.("OPD Billing")
                        }
                    >
                        <Plus size={18} />
                        Create New Bill
                    </button>
                </div>
            </div>

            {/* ==================================================
                DATE RANGE AND DAY FILTER
            ================================================== */}

            <div className="billing-date-filter-card">

                <div className="billing-date-filter-heading">
                    <div>
                        <h2>
                            <CalendarDays size={19} />
                            Billing Date & Day Filter
                        </h2>

                        <p>
                            Filter billing records by date range and weekday.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="billing-date-clear-btn"
                        onClick={clearDateFilters}
                        disabled={
                            !dateFrom &&
                            !dateTo &&
                            dayFilter === "All"
                        }
                    >
                        <X size={16} />
                        Clear Filters
                    </button>
                </div>

                <div className="billing-date-filter-controls">

                    <div className="billing-date-filter-field">
                        <label htmlFor="billing-date-from">
                            From Date
                        </label>

                        <input
                            id="billing-date-from"
                            type="date"
                            value={dateFrom}
                            max={dateTo || undefined}
                            onChange={(e) =>
                                setDateFrom(e.target.value)
                            }
                        />
                    </div>

                    <div className="billing-date-filter-field">
                        <label htmlFor="billing-date-to">
                            To Date
                        </label>

                        <input
                            id="billing-date-to"
                            type="date"
                            value={dateTo}
                            min={dateFrom || undefined}
                            onChange={(e) =>
                                setDateTo(e.target.value)
                            }
                        />
                    </div>

                    <div className="billing-date-filter-field">
                        <label htmlFor="billing-day-filter">
                            Select Day
                        </label>

                        <select
                            id="billing-day-filter"
                            value={dayFilter}
                            onChange={(e) =>
                                setDayFilter(e.target.value)
                            }
                        >
                            <option value="All">All Days</option>
                            <option value="Monday">Monday</option>
                            <option value="Tuesday">Tuesday</option>
                            <option value="Wednesday">Wednesday</option>
                            <option value="Thursday">Thursday</option>
                            <option value="Friday">Friday</option>
                            <option value="Saturday">Saturday</option>
                            <option value="Sunday">Sunday</option>
                        </select>
                    </div>

                </div>

                <div className="billing-date-filter-result">
                    <span>
                        Showing{" "}
                        <strong>{dateFilteredBills.length}</strong>{" "}
                        billing records
                    </span>

                    {(dateFrom || dateTo || dayFilter !== "All") && (
                        <span className="billing-active-filter">
                            Filter Applied
                        </span>
                    )}
                </div>

            </div>

            {/* ==================================================
                SUMMARY CARDS
            ================================================== */}

            <div className="billing-stats-grid">
                <StatCard
                    title="Total Revenue"
                    value={formatCurrency(summary.totalRevenue)}
                    icon={Wallet}
                    color="green"
                    subtitle="Amount collected"
                />

                <StatCard
                    title="Total Bills"
                    value={summary.totalBills}
                    icon={Receipt}
                    color="blue"
                    subtitle="Total invoices generated"
                />

                <StatCard
                    title="Pending Amount"
                    value={formatCurrency(summary.pendingAmount)}
                    icon={Clock}
                    color="orange"
                    subtitle="Outstanding payments"
                />

                <StatCard
                    title="Paid Bills"
                    value={summary.paidBills}
                    icon={CheckCircle}
                    color="purple"
                    subtitle="Successfully completed"
                />
            </div>

            {/* ==================================================
                BILLING OVERVIEW
            ================================================== */}

            <div className="billing-overview-grid">

                <div className="billing-overview-card revenue-card">
                    <div className="overview-top">
                        <div>
                            <span className="overview-label">
                                Total Billing Amount
                            </span>

                            <h2>
                                {formatCurrency(summary.totalAmount)}
                            </h2>

                            <p>
                                All recorded department charges
                            </p>
                        </div>

                        <div className="overview-icon">
                            <Wallet size={23} />
                        </div>
                    </div>

                    <div className="revenue-progress">
                        <div className="progress-heading">
                            <span>Payment Collection</span>
                            <strong>{paidPercentage}%</strong>
                        </div>

                        <div className="progress-track">
                            <div
                                className="progress-fill"
                                style={{
                                    width: `${Math.min(paidPercentage, 100)}%`
                                }}
                            />
                        </div>

                        <div className="progress-footer">
                            <span>
                                Collected: {formatCurrency(summary.totalRevenue)}
                            </span>

                            <span>
                                Total: {formatCurrency(summary.totalAmount)}
                            </span>
                        </div>
                    </div>
                </div>

                <div className="billing-overview-card pending-card">
                    <div className="overview-top">
                        <div>
                            <span className="overview-label">
                                Outstanding Balance
                            </span>

                            <h2>
                                {formatCurrency(summary.pendingAmount)}
                            </h2>

                            <p>
                                {summary.pendingBills} bills require payment
                            </p>
                        </div>

                        <div className="overview-icon pending-icon">
                            <Clock size={23} />
                        </div>
                    </div>

                    <button
                        type="button"
                        className="overview-link"
                        onClick={() =>
                            onNavigate?.("Pending Bills")
                        }
                    >
                        View Pending Bills
                        <ArrowUpRight size={17} />
                    </button>
                </div>
            </div>

            {/* ==================================================
                DEPARTMENT BILLING
            ================================================== */}

            <div className="billing-section">
                <div className="billing-section-heading">
                    <div>
                        <h2>Department Billing</h2>

                        <p>
                            Department-wise patient billing and transactions.
                        </p>
                    </div>

                    <Building2
                        size={22}
                        className="section-heading-icon"
                    />
                </div>

                <div className="billing-department-grid">
                    {departmentTotals.map((department) => {
                        const Icon = department.icon;

                        return (
                            <button
                                type="button"
                                className="billing-department-card"
                                key={department.name}
                                onClick={() =>
                                    onNavigate?.(department.page)
                                }
                            >
                                <div className="department-card-top">
                                    <div
                                        className={`department-icon ${department.color}`}
                                    >
                                        <Icon size={23} />
                                    </div>

                                    <ArrowUpRight
                                        size={19}
                                        className="department-arrow"
                                    />
                                </div>

                                <h3>{department.name}</h3>

                                <p>{department.description}</p>

                                <div className="department-card-footer">
                                    <div>
                                        <strong>{department.count}</strong>
                                        <span>Bills</span>
                                    </div>

                                    <div className="department-amount">
                                        <strong>
                                            {formatCurrency(department.amount)}
                                        </strong>

                                        <span>Total amount</span>
                                    </div>
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* ==================================================
                RECENT TRANSACTIONS
            ================================================== */}

            <div className="billing-section recent-billing-section">
                <div className="billing-section-heading">
                    <div>
                        <h2>Recent Transactions</h2>

                        <p>
                            Latest billing records from all departments.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="billing-view-all"
                        onClick={() =>
                            onNavigate?.("Invoice Receipt")
                        }
                    >
                        View All
                        <ArrowRight size={17} />
                    </button>
                </div>

                {/* SEARCH AND STATUS FILTER */}

                <div className="billing-table-toolbar">
                    <div className="billing-table-search">
                        <input
                            type="search"
                            value={search}
                            onChange={(e) =>
                                setSearch(e.target.value)
                            }
                            placeholder="Search invoice, patient, department..."
                        />
                    </div>

                    <select
                        value={statusFilter}
                        onChange={(e) =>
                            setStatusFilter(e.target.value)
                        }
                        aria-label="Filter by payment status"
                    >
                        <option value="All">All Status</option>
                        <option value="Paid">Paid</option>
                        <option value="Partial">Partial</option>
                        <option value="Unpaid">Unpaid</option>
                    </select>
                </div>

                {/* TRANSACTION TABLE */}

                {recentBills.length > 0 ? (
                    <div className="billing-table-wrapper">
                        <table className="billing-table">
                            <thead>
                                <tr>
                                    <th>Invoice ID</th>
                                    <th>Patient Details</th>
                                    <th>Department</th>
                                    <th>Service</th>
                                    <th>Total Amount</th>
                                    <th>Paid</th>
                                    <th>Pending</th>
                                    <th>Status</th>
                                    <th>Date</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>

                            <tbody>
                                {recentBills.map((bill, index) => (
                                    <tr
                                        key={`${bill.sourceType}-${bill.id}-${index}`}
                                    >
                                        <td>
                                            <strong>{bill.billId}</strong>
                                        </td>

                                        <td>
                                            <div className="billing-table-patient">
                                                <strong>
                                                    {bill.patientName || "N/A"}
                                                </strong>

                                                <span>
                                                    {bill.patientId || "N/A"}
                                                </span>

                                                {bill.phone && (
                                                    <span>{bill.phone}</span>
                                                )}
                                            </div>
                                        </td>

                                        <td>{bill.department}</td>

                                        <td>{bill.serviceName}</td>

                                        <td>
                                            {formatCurrency(bill.amount)}
                                        </td>

                                        <td className="billing-table-paid">
                                            {formatCurrency(bill.paidAmount)}
                                        </td>

                                        <td className="billing-table-pending">
                                            {formatCurrency(bill.pendingAmount)}
                                        </td>

                                        <td>
                                            <span
                                                className={`billing-table-status ${bill.status.toLowerCase()}`}
                                            >
                                                {bill.status}
                                            </span>
                                        </td>

                                        <td>
                                            {formatBillDate(bill.date)}
                                        </td>

                                        <td>
                                            <div className="billing-table-actions">
                                                <button
                                                    type="button"
                                                    className="billing-action-view"
                                                    title="View Invoice"
                                                    onClick={() =>
                                                        handleViewBill(bill)
                                                    }
                                                >
                                                    <Eye size={17} />
                                                </button>

                                                <button
                                                    type="button"
                                                    className="billing-action-payment"
                                                    title="Payment Collection"
                                                    disabled={
                                                        bill.pendingAmount <= 0
                                                    }
                                                    onClick={() =>
                                                        onNavigate?.(
                                                            "Payment Collection"
                                                        )
                                                    }
                                                >
                                                    <CreditCard size={17} />
                                                </button>

                                                <button
                                                    type="button"
                                                    className="billing-action-delete"
                                                    title={
                                                        bill.sourceType === "central"
                                                            ? "Delete Invoice"
                                                            : "Manage in Department"
                                                    }
                                                    disabled={
                                                        bill.sourceType !== "central"
                                                    }
                                                    onClick={() =>
                                                        handleDeleteBill(bill)
                                                    }
                                                >
                                                    <Trash2 size={17} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="billing-empty-state">
                        <div className="empty-icon">
                            <FileText size={32} />
                        </div>

                        <h3>No billing records available</h3>

                        <p>
                            No transactions match the selected date,
                            day, search, or payment-status filters.
                        </p>

                        <button
                            type="button"
                            className="billing-create-btn"
                            onClick={() =>
                                onNavigate?.("OPD Billing")
                            }
                        >
                            <Plus size={17} />
                            Create First Bill
                        </button>
                    </div>
                )}
            </div>

            {/* ==================================================
                QUICK ACTIONS
            ================================================== */}

            <div className="billing-quick-actions">
                <div>
                    <h2>Quick Actions</h2>

                    <p>
                        Access frequently used billing operations.
                    </p>
                </div>

                <div className="quick-action-buttons">
                    <button
                        type="button"
                        onClick={() =>
                            onNavigate?.("Payment Collection")
                        }
                    >
                        <CreditCard size={18} />
                        Payment Collection
                    </button>

                    <button
                        type="button"
                        onClick={() =>
                            onNavigate?.("Pending Bills")
                        }
                    >
                        <Clock size={18} />
                        Pending Bills
                    </button>

                    <button
                        type="button"
                        onClick={() =>
                            onNavigate?.("Billing Reports")
                        }
                    >
                        <Activity size={18} />
                        Billing Reports
                    </button>
                </div>
            </div>

            {/* ==================================================
                VIEW INVOICE MODAL
            ================================================== */}

            {showViewModal && selectedBill && (
                <div
                    className="billing-view-modal-overlay"
                    onClick={closeViewModal}
                >
                    <div
                        className="billing-view-modal"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="billing-view-modal-header">
                            <div>
                                <h2>Invoice Details</h2>

                                <p>
                                    Invoice: {selectedBill.billId}
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={closeViewModal}
                                aria-label="Close invoice details"
                            >
                                <X size={21} />
                            </button>
                        </div>

                        <div className="billing-view-details-grid">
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
                                <span>Phone</span>
                                <strong>
                                    {selectedBill.phone || "N/A"}
                                </strong>
                            </div>

                            <div>
                                <span>Department</span>
                                <strong>
                                    {selectedBill.department || "N/A"}
                                </strong>
                            </div>

                            <div>
                                <span>Service / Medicines</span>
                                <strong>
                                    {selectedBill.serviceName || "N/A"}
                                </strong>
                            </div>

                            <div>
                                <span>Invoice Date</span>
                                <strong>
                                    {formatBillDate(selectedBill.date)}
                                </strong>
                            </div>

                            <div>
                                <span>Payment Status</span>

                                <strong
                                    className={`billing-detail-status ${selectedBill.status.toLowerCase()}`}
                                >
                                    {selectedBill.status}
                                </strong>
                            </div>

                            <div>
                                <span>Payment Method</span>
                                <strong>
                                    {selectedBill.paymentMethod || "N/A"}
                                </strong>
                            </div>

                            <div>
                                <span>Invoice Source</span>
                                <strong>
                                    {selectedBill.sourceType === "central"
                                        ? "Central Billing"
                                        : "Department Record"}
                                </strong>
                            </div>
                        </div>

                        <div className="billing-view-amounts">
                            <div>
                                <span>Total Amount</span>
                                <strong>
                                    {formatCurrency(selectedBill.amount)}
                                </strong>
                            </div>

                            <div>
                                <span>Paid Amount</span>
                                <strong className="billing-detail-paid">
                                    {formatCurrency(selectedBill.paidAmount)}
                                </strong>
                            </div>

                            <div>
                                <span>Pending Amount</span>
                                <strong className="billing-detail-pending">
                                    {formatCurrency(selectedBill.pendingAmount)}
                                </strong>
                            </div>
                        </div>

                        <div className="billing-view-modal-actions">
                            {selectedBill.sourceType === "central" && (
                                <button
                                    type="button"
                                    className="billing-modal-delete-btn"
                                    onClick={() =>
                                        handleDeleteBill(selectedBill)
                                    }
                                >
                                    <Trash2 size={17} />
                                    Delete Invoice
                                </button>
                            )}

                            <button
                                type="button"
                                className="billing-modal-close-btn"
                                onClick={closeViewModal}
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}

        </div>
    );
}
