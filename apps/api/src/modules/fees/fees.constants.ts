export const PAYMENT_METHODS = ['Cash', 'Bank Deposit', 'JazzCash', 'Easypaisa', '1Bill / Kuickpay', 'Cheque', 'Online Transfer'];

/**
 * Overdue part of an open challan (alias `i`, bind today's date): everything once past due,
 * otherwise only the arrears it carried in.
 */
export const OVERDUE_SQL = 'CASE WHEN i.due_date < ? THEN i.net - i.paid ELSE GREATEST(LEAST(i.arrears, i.net) - i.paid, 0) END';
