
export const initialBills = [
    {
        id: 1,
        billNumber: "INV-1001",
        patientName: "Arun Kumar",
        patientId: "PAT001",
        department: "OPD",
        serviceName: "General Consultation",
        amount: 500,
        paidAmount: 500,
        paymentStatus: "Paid",
        paymentMethod: "Cash",
        date: "2026-11-24",
    },
    {
        id: 2,
        billNumber: "INV-1002",
        patientName: "Priya Devi",
        patientId: "PAT002",
        department: "Laboratory",
        serviceName: "Blood Test",
        amount: 800,
        paidAmount: 400,
        paymentStatus: "Partial",
        paymentMethod: "UPI",
        date: "2026-11-24",
    },
    {
        id: 3,
        billNumber: "INV-1003",
        patientName: "Rahul Kumar",
        patientId: "PAT003",
        department: "Radiology",
        serviceName: "X-Ray",
        amount: 1200,
        paidAmount: 0,
        paymentStatus: "Pending",
        paymentMethod: "",
        date: "2026-11-24",
    },
    {
        id: 4,
        billNumber: "INV-1004",
        patientName: "Meena Devi",
        patientId: "PAT004",
        department: "Pharmacy",
        serviceName: "Medicine Purchase",
        amount: 1500,
        paidAmount: 1500,
        paymentStatus: "Paid",
        paymentMethod: "Card",
        date: "2026-11-24",
    },
];

// Payment methods
export const paymentMethods = [
    "Cash",
    "UPI",
    "Credit Card",
    "Debit Card",
    "Net Banking",
    "Cheque",
];

export default initialBills;
