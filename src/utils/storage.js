// ============================================
// BILLING STORAGE KEYS
// ============================================

export const BILLING_KEY = "hospitalBillingData";
export const REFUND_KEY = "hospitalRefundData";
export const PAYMENT_KEY = "hospitalPaymentData";

// ============================================
// DEPARTMENT STORAGE KEYS
// ============================================

export const LAB_KEYS = [
    "doctorMedicalRecords",
    "labRequestStatuses"
];

export const RADIOLOGY_KEYS = [
    "radiologyDoctorRequests",
    "radiologyReportEntries",
    "radiologyReportCentre"
];

export const PHARMACY_KEYS = [
    "pharmacySales",
    "doctorPrescriptions",
    "pharmacyMedicines"
];

export const PATIENT_KEY = "hospitalPatients";

// ============================================
// SAFELY READ LOCAL STORAGE
// ============================================

export const getData = (key, defaultValue = []) => {
    try {
        const storedData = localStorage.getItem(key);

        if (storedData === null) {
            return defaultValue;
        }

        const parsedData = JSON.parse(storedData);

        return parsedData ?? defaultValue;

    } catch (error) {
        console.error(`Storage read error (${key}):`, error);
        return defaultValue;
    }
};

// ============================================
// NOTIFY APPLICATION WHEN DATA CHANGES
// ============================================

export const notifyDataUpdated = (key) => {
    if (typeof window === "undefined") return;

    window.dispatchEvent(
        new CustomEvent("hospital-data-updated", {
            detail: { key }
        })
    );

    window.dispatchEvent(
        new Event("billing-data-updated")
    );
};

// ============================================
// SAVE LOCAL STORAGE DATA
// ============================================

export const saveData = (key, data) => {
    try {
        localStorage.setItem(key, JSON.stringify(data));

        notifyDataUpdated(key);

        return true;

    } catch (error) {
        console.error(`Storage save error (${key}):`, error);
        return false;
    }
};

// ============================================
// REMOVE LOCAL STORAGE DATA
// ============================================

export const removeData = (key) => {
    try {
        localStorage.removeItem(key);

        notifyDataUpdated(key);

        return true;

    } catch (error) {
        console.error(`Storage remove error (${key}):`, error);
        return false;
    }
};

// ============================================
// READ ALL DEPARTMENT DATA
// ============================================

export const getDepartmentData = () => {
    return {
        laboratory: LAB_KEYS.flatMap(key => {
            const data = getData(key, []);
            return Array.isArray(data) ? data : [];
        }),

        radiology: RADIOLOGY_KEYS.flatMap(key => {
            const data = getData(key, []);
            return Array.isArray(data) ? data : [];
        }),

        pharmacy: PHARMACY_KEYS.flatMap(key => {
            const data = getData(key, []);
            return Array.isArray(data) ? data : [];
        })
    };
};

// ============================================
// BILLING DATA HELPERS
// ============================================

export const getBillingData = () => {
    const data = getData(BILLING_KEY, []);
    return Array.isArray(data) ? data : [];
};

export const getPaymentData = () => {
    const data = getData(PAYMENT_KEY, []);
    return Array.isArray(data) ? data : [];
};

export const getRefundData = () => {
    const data = getData(REFUND_KEY, []);
    return Array.isArray(data) ? data : [];
};