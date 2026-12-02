
export const formatCurrency = (amount) => {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
    }).format(Number(amount) || 0);
};

export const generateBillNumber = () => {
    return `INV-${Date.now()}`;
};

export const getBillStatus = (bill) => {
    const total = Number(bill.amount || bill.totalAmount || 0);
    const paid = Number(bill.paidAmount || 0);

    if (total > 0 && paid >= total) return "Paid";
    if (paid > 0) return "Partial";
    return "Pending";
};

// Dashboard summary
export const getBillingSummary = (bills = []) => {
    const totalBills = bills.length;

    const totalRevenue = bills.reduce(
        (sum, bill) => sum + Number(bill.paidAmount || 0),
        0
    );

    const totalAmount = bills.reduce(
        (sum, bill) =>
            sum + Number(bill.amount || bill.totalAmount || 0),
        0
    );

    const pendingAmount = Math.max(0, totalAmount - totalRevenue);

    const paidBills = bills.filter(
        (bill) => getBillStatus(bill) === "Paid"
    ).length;

    return {
        totalRevenue,
        totalBills,
        totalAmount,
        pendingAmount,
        paidBills,
        pendingBills: bills.filter(
            (bill) => getBillStatus(bill) !== "Paid"
        ).length,
    };
};

// Department summary
export const getDepartmentSummary = (bills = []) => {
    const departments = {};

    bills.forEach((bill) => {
        const name = bill.department || "Other";
        const amount = Number(bill.amount || bill.totalAmount || 0);
        const paid = Number(bill.paidAmount || 0);

        if (!departments[name]) {
            departments[name] = {
                department: name,
                totalBills: 0,
                totalAmount: 0,
                collectedAmount: 0,
                pendingAmount: 0,
            };
        }

        departments[name].totalBills += 1;
        departments[name].totalAmount += amount;
        departments[name].collectedAmount += paid;
        departments[name].pendingAmount += Math.max(0, amount - paid);
    });

    return Object.values(departments);
};
