export type AgencyStatus = "active" | "suspended";
export type OrderStatus = "completed" | "pending" | "cancelled" | "refunded";

export type Agency = {
  id: string;
  agency_name: string;
  representative_name: string;
  email: string;
  referral_code: string;
  base_item_url?: string | null;
  status: AgencyStatus;
  issued_at: string;
  created_at: string;
  updated_at: string;
};

export type Sale = {
  id: string;
  order_number: string;
  sale_date: string;
  agency_id: string | null;
  referral_code: string;
  product_name: string;
  sale_amount: number;
  order_status: OrderStatus;
  created_at: string;
};

export type AgencyWithStats = Agency & {
  dedicated_url: string;
  cumulative_sales: number;
  order_count: number;
  month_sales: number;
};
