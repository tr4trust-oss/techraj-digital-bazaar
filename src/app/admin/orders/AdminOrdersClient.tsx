// src/app/admin/orders/AdminOrdersClient.tsx
"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Filter,
  Eye,
  CheckCircle,
  XCircle,
  MoreVertical,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ListFilter,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import Modal from "@/components/ui/Modal";
import { useModal } from "@/hooks/useModal";

interface OrderItem {
  id: string;
  variant: {
    variant_name: string;
    product: {
      name: string;
    };
  };
  quantity: number;
}

interface Order {
  id: string;
  order_number: string;
  user: {
    full_name: string;
    email: string;
    phone: string;
  };
  total_amount: number;
  final_amount: number;
  status: "pending" | "processing" | "completed" | "cancelled" | "refunded";
  payment_method: "wallet" | "esewa" | "khalti" | "bank_transfer";
  payment_status: "pending" | "paid" | "failed";
  delivery_type: "auto" | "manual";
  created_at: string;
  order_items: OrderItem[];
}

export default function AdminOrdersClient({
  initialOrders,
  initialTotal,
}: {
  initialOrders: any[];
  initialTotal?: number;
}) {
  const router = useRouter();
  const safeInitialOrders = Array.isArray(initialOrders) ? initialOrders : [];
  const resolvedInitialTotal = initialTotal ?? safeInitialOrders.length;

  const { modalState, closeModal, showConfirm } = useModal();

  // State
  const [orders, setOrders] = useState(safeInitialOrders);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const isFirstRender = useRef(true);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [selectedOrders, setSelectedOrders] = useState<string[]>([]);

  // Filters & Pagination State
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(
    Math.max(1, Math.ceil(resolvedInitialTotal / 10)),
  );
  const [totalCount, setTotalCount] = useState(resolvedInitialTotal);

  useEffect(() => {
    const nextOrders = Array.isArray(initialOrders) ? initialOrders : [];
    const nextTotal = initialTotal ?? nextOrders.length;
    setOrders(nextOrders);
    setTotalCount(nextTotal);
    setTotalPages(Math.max(1, Math.ceil(nextTotal / 10)));
  }, [initialOrders, initialTotal]);

  const fetchOrders = async (page = currentPage) => {
    setLoading(true);
    setFetchError(null);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        status: statusFilter,
        payment: paymentFilter,
        search: searchTerm,
        limit: "10",
      });
      const res = await fetch(`/api/admin/orders?${params.toString()}`);
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || "Failed to fetch orders");
      }
      if (data && Array.isArray(data.orders)) {
        setOrders(data.orders);
        setTotalPages(Math.max(1, data.totalPages || 1));
        setTotalCount(data.total ?? data.orders.length);
      }
    } catch (error: any) {
      console.error("Fetch error:", error);
      setFetchError(error?.message || "Failed to fetch orders");
    } finally {
      setLoading(false);
    }
  };

  // Trigger fetch on filter change — skip first render since SSR already provides page 1
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const delayDebounce = setTimeout(() => {
      setCurrentPage(1);
      fetchOrders(1);
    }, 500);
    return () => clearTimeout(delayDebounce);
  }, [searchTerm, statusFilter, paymentFilter]);

  const performStatusUpdate = async (orderId: string, newStatus: string) => {
    setUpdatingId(orderId);
    setFetchError(null);
    try {
      const res = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, updates: { status: newStatus } }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setOrders((prev) =>
          prev.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  ...(data.order || {}),
                  status: newStatus,
                }
              : o,
          ),
        );
        setActiveMenuId(null);
      } else {
        setFetchError(data.error || "Failed to update status.");
      }
    } catch (error: any) {
      console.error("Update failed", error);
      setFetchError(error?.message || "Failed to update order status");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleStatusUpdate = (orderId: string, newStatus: string) => {
    if (newStatus === "cancelled") {
      showConfirm(
        "Cancel Order",
        "This will mark the order as cancelled and send a cancellation email to the customer.",
        () => performStatusUpdate(orderId, newStatus),
        "Yes, cancel order",
        "Keep order",
      );
      return;
    }
    performStatusUpdate(orderId, newStatus);
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = () => setActiveMenuId(null);
    if (activeMenuId) {
      document.addEventListener("click", handleClickOutside);
    }
    return () => document.removeEventListener("click", handleClickOutside);
  }, [activeMenuId]);

  return (
    <>
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
      {/* Header & Filters */}
      <div className="p-4 md:p-6 border-b border-slate-200 bg-gradient-to-r from-slate-50 to-slate-100 space-y-3">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            className="w-full pl-11 pr-4 py-2.5 border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 text-slate-700 placeholder:text-slate-400 bg-white transition-shadow text-sm"
            placeholder="Search by Order ID, Name, or Email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <select
              className="w-full pl-10 pr-3 py-2.5 border border-slate-300 rounded-xl outline-none text-slate-700 bg-white focus:ring-2 focus:ring-indigo-500 cursor-pointer appearance-none text-sm"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Status</option>
              <option value="pending">Pending</option>
              <option value="processing">Processing</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
          <div className="relative flex-1">
            <ListFilter className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <select
              className="w-full pl-10 pr-3 py-2.5 border border-slate-300 rounded-xl outline-none text-slate-700 bg-white focus:ring-2 focus:ring-indigo-500 cursor-pointer appearance-none text-sm"
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
            >
              <option value="all">All Payments</option>
              <option value="wallet">Wallet</option>
              <option value="esewa">eSewa</option>
              <option value="khalti">Khalti</option>
              <option value="bank_transfer">Bank Transfer</option>
            </select>
          </div>
        </div>
      </div>

      {fetchError && (
        <div className="px-4 md:px-6 py-3 bg-red-50 border-b border-red-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm text-red-700">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{fetchError}</span>
          </div>
          <button
            onClick={() => fetchOrders(currentPage)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-600 text-white text-xs font-semibold rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Try Again
          </button>
        </div>
      )}

      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              {["Order Info", "Customer", "Amount", "Status", "Actions"].map(
                (head) => (
                  <th
                    key={head}
                    className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider"
                  >
                    {head}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {orders.length === 0 && !loading ? (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center">
                  <div className="flex flex-col items-center text-slate-400">
                    <Search className="h-10 w-10 mb-2 opacity-20" />
                    <p>No orders found matching your filters.</p>
                  </div>
                </td>
              </tr>
            ) : (
              orders.map((order) => (
                <tr
                  key={order.id}
                  className="hover:bg-slate-50 transition-colors group"
                >
                  <td className="px-6 py-4">
                    <span className="font-mono font-bold text-indigo-600 bg-indigo-50 px-2 py-1 rounded text-sm">
                      #{order.order_number || `LEGACY-${(order.id || "").slice(0, 8).toUpperCase() || "UNKNOWN"}`}
                    </span>
                    <div className="text-xs text-slate-500 mt-1.5 flex items-center gap-1">
                      {formatOrderDate(order.created_at)}
                      <span className="text-slate-300">•</span>
                      {formatOrderTime(order.created_at)}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="font-medium text-slate-900">
                      {order.user?.full_name || "Guest User"}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {order.user?.email}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm font-bold text-slate-900">
                      Rs. {order.final_amount ?? 0}
                    </div>
                    <div className="text-xs text-slate-500 capitalize flex items-center gap-1 mt-0.5">
                      {formatPaymentMethod(order.payment_method)}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col items-start gap-1">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border ${getStatusStyle(order.status)}`}
                      >
                        {(order.status || "unknown").toUpperCase()}
                      </span>
                      {order.fulfillment_status && (
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 px-1.5">
                          Delivery: {order.fulfillment_status}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right relative">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveMenuId(
                          activeMenuId === order.id ? null : order.id,
                        );
                      }}
                      className="p-2 hover:bg-slate-100 rounded-lg transition-colors text-slate-400 hover:text-slate-700"
                    >
                      {updatingId === order.id ? (
                        <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
                      ) : (
                        <MoreVertical className="h-5 w-5" />
                      )}
                    </button>

                    {activeMenuId === order.id && (
                      <div className="absolute right-8 top-12 w-48 bg-white rounded-xl shadow-xl border border-slate-200 py-1.5 z-20 overflow-hidden animate-in fade-in zoom-in-95 duration-100 origin-top-right">
                        <button
                          onClick={() => {
                            setActiveMenuId(null);
                            router.push(`/admin/orders/${order.id}`);
                          }}
                          className="w-full text-left px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 hover:text-indigo-600 flex items-center gap-2 transition-colors"
                        >
                          <Eye className="h-4 w-4" /> View Details
                        </button>
                        <div className="h-px bg-slate-100 my-1" />
                        {order.status !== "completed" && (
                          <button
                            onClick={() => handleStatusUpdate(order.id, "completed")}
                            className="w-full text-left px-4 py-2.5 text-sm text-emerald-600 hover:bg-emerald-50 flex items-center gap-2 transition-colors"
                          >
                            <CheckCircle className="h-4 w-4" /> Mark Completed
                          </button>
                        )}
                        {order.status !== "cancelled" && (
                          <button
                            onClick={() => handleStatusUpdate(order.id, "cancelled")}
                            className="w-full text-left px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2 transition-colors"
                          >
                            <XCircle className="h-4 w-4" /> Cancel Order
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Card View */}
      <div className="md:hidden divide-y divide-slate-100">
        {orders.length === 0 && !loading ? (
          <div className="px-4 py-12 text-center">
            <div className="flex flex-col items-center text-slate-400">
              <Search className="h-10 w-10 mb-2 opacity-20" />
              <p>No orders found matching your filters.</p>
            </div>
          </div>
        ) : (
          orders.map((order) => (
            <div key={order.id} className="p-4 space-y-3 hover:bg-slate-50 transition-colors">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-indigo-600 bg-indigo-50 px-2 py-1 rounded text-xs shrink-0">
                  #{order.order_number || `LEGACY-${(order.id || "").slice(0, 8).toUpperCase() || "UNKNOWN"}`}
                </span>
                <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border ${getStatusStyle(order.status)}`}>
                  {(order.status || "unknown").toUpperCase()}
                </span>
              </div>

              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 text-sm truncate">
                    {order.user?.full_name || "Guest User"}
                  </div>
                  <div className="text-xs text-slate-500 truncate">{order.user?.email}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-bold text-slate-900 text-sm">Rs. {order.final_amount ?? 0}</div>
                  <div className="text-xs text-slate-500 capitalize">{formatPaymentMethod(order.payment_method)}</div>
                </div>
              </div>

              <div className="text-xs text-slate-400">
                {formatOrderDate(order.created_at)} {formatOrderTime(order.created_at)}
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => router.push(`/admin/orders/${order.id}`)}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors"
                >
                  <Eye className="h-3.5 w-3.5" /> View
                </button>
                {order.status !== "completed" && (
                  <button
                    onClick={() => handleStatusUpdate(order.id, "completed")}
                    disabled={updatingId === order.id}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-emerald-600 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors disabled:opacity-50"
                  >
                    {updatingId === order.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle className="h-3.5 w-3.5" />
                    )}
                    Complete
                  </button>
                )}
                {order.status !== "cancelled" && (
                  <button
                    onClick={() => handleStatusUpdate(order.id, "cancelled")}
                    disabled={updatingId === order.id}
                    className="flex-1 flex items-center justify-center gap-1.5 py-2 text-xs font-semibold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors disabled:opacity-50"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Cancel
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Pagination */}
      <div className="p-4 md:p-6 border-t border-slate-200 flex items-center justify-between gap-4 bg-slate-50/50">
        <p className="text-xs md:text-sm text-slate-600">
          <span className="font-bold text-slate-900">{orders.length}</span>
          <span className="text-slate-400"> / </span>
          <span className="font-bold text-slate-900">{totalCount}</span>
          <span className="hidden sm:inline"> orders</span>
        </p>
        <div className="flex gap-2">
          <button
            disabled={currentPage === 1 || loading}
            onClick={() => { setCurrentPage((prev) => prev - 1); fetchOrders(currentPage - 1); }}
            className="p-2 border border-slate-300 rounded-lg hover:bg-white hover:text-indigo-600 disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-slate-400 transition-colors bg-white text-slate-600 shadow-sm"
          >
            <ChevronLeft className="h-4 w-4 md:h-5 md:w-5" />
          </button>
          <span className="flex items-center px-3 md:px-4 bg-white border border-slate-300 rounded-lg text-xs md:text-sm font-medium text-slate-700 shadow-sm whitespace-nowrap">
            {currentPage} / {totalPages || 1}
          </span>
          <button
            disabled={currentPage === totalPages || loading}
            onClick={() => { setCurrentPage((prev) => prev + 1); fetchOrders(currentPage + 1); }}
            className="p-2 border border-slate-300 rounded-lg hover:bg-white hover:text-indigo-600 disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-slate-400 transition-colors bg-white text-slate-600 shadow-sm"
          >
            <ChevronRight className="h-4 w-4 md:h-5 md:w-5" />
          </button>
        </div>
      </div>
    </div>
    <Modal
      isOpen={modalState.isOpen}
      onClose={closeModal}
      type={modalState.type}
      title={modalState.title}
      message={modalState.message}
      confirmText={modalState.confirmText}
      cancelText={modalState.cancelText}
      onConfirm={modalState.onConfirm}
      showConfirmButton={modalState.showConfirmButton}
    />
    </>
  );
}

function formatPaymentMethod(method?: string | null) {
  if (!method || typeof method !== "string") return "N/A";
  return method.replace(/_/g, " ");
}

function formatOrderDate(createdAt?: string | null) {
  if (!createdAt) return "N/A";
  const d = new Date(createdAt);
  return Number.isNaN(d.getTime()) ? "N/A" : d.toLocaleDateString();
}

function formatOrderTime(createdAt?: string | null) {
  if (!createdAt) return "";
  const d = new Date(createdAt);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function getStatusStyle(status?: string | null) {
  switch (status) {
    case "completed":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "pending":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "processing":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "cancelled":
      return "bg-red-50 text-red-700 border-red-200";
    default:
      return "bg-slate-50 text-slate-700 border-slate-200";
  }
}
