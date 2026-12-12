import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Page } from "zmp-ui";
import { api } from "../api";
import Icon from "../components/Icon";
import { OrderProgress } from "../components/OrderTimeline";
import Skeleton, { EmptyState } from "../components/Skeleton";
import SubHero from "../components/SubHero";
import { useDataVersion } from "../data";
import { ORDER_STATUS_LABEL, Order } from "../types";
import { dmy, formatDateTime, spanText } from "../utils";

/** The "Nhận hàng" screen: what is on its way, what arrived short, and what arrived recently. */
type View = "waiting" | "partial" | "received";
const TABS: [View, string][] = [["waiting", "Chờ nhận"], ["partial", "Nhận thiếu"], ["received", "Đã nhận"]];
const EMPTY: Record<View, [string, string]> = {
  waiting: ["Không có đơn nào đang chờ hàng", "Đơn được tạo, duyệt hoặc đặt nhà cung cấp sẽ hiện ở đây"],
  partial: ["Không có đơn nhận thiếu", "Đơn nhận chưa đủ hàng sẽ hiện ở đây để nhận tiếp hoặc chốt"],
  received: ["Chưa có đơn nhận trong 7 ngày qua", "Đơn đã nhận đủ hoặc đã chốt thiếu hiện ở đây trong 7 ngày"],
};

export default function ReceivingPage() {
  const nav = useNavigate();
  const version = useDataVersion();
  const [view, setView] = useState<View>("waiting");
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      setOrders((await api.orders({ status: view })).orders);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không tải được đơn hàng");
    }
  }, [view]);
  useEffect(() => { setOrders(null); }, [view]);
  useEffect(() => { load(); }, [load, version]);

  const info = (o: Order) => {
    if (view === "waiting") {
      const since = o.orderedAt || o.approvedAt || o.createdAt;
      return <span className="meta-item wait"><Icon name="clock" size={14} /> Chờ {spanText(since)}</span>;
    }
    if (view === "partial") {
      return <span className="meta-item bad"><Icon name="box" size={14} /> Nhận {o.receivedQty}/{o.totalQty} · còn thiếu {Math.max(0, o.totalQty - o.receivedQty)}{o.receivedAt ? ` · ${spanText(o.receivedAt)} trước` : ""}</span>;
    }
    return <span className="meta-item"><Icon name="check" size={14} /> {o.receivedAt ? formatDateTime(o.receivedAt) : ""}{o.receivedByName ? ` · ${o.receivedByName}` : ""}</span>;
  };

  return (
    <Page className="page">
      <SubHero title="Nhận hàng" />
      <div className="segmented">
        {TABS.map(([k, v]) => <button key={k} className={view === k ? "active" : ""} onClick={() => setView(k)}>{v}</button>)}
      </div>

      {error && <div className="error">{error} <button className="link" onClick={load}>Thử lại</button></div>}
      {!orders && !error && <Skeleton count={3} />}
      {orders && orders.length === 0 && <EmptyState icon={<Icon name="box" size={34} />} title={EMPTY[view][0]} hint={EMPTY[view][1]} />}
      <div className="list">
        {(orders || []).map((o) => (
          <div key={o.id} className="card order-card" role="button" onClick={() => nav(`/orders/${o.id}`)}>
            <div className="card-top">
              <span className="card-title">{o.storeName} · {dmy(o.orderDate)}</span>
              <span className={`badge order-${o.status}`}>{ORDER_STATUS_LABEL[o.status]}</span>
            </div>
            <div className="meta">
              <span className="meta-item"><Icon name="box" size={14} /> {o.itemCount} mặt hàng</span>
              {o.supplier && <span className="meta-item"><Icon name="store" size={14} /> {o.supplier}</span>}
              {info(o)}
            </div>
            <OrderProgress order={o} />
            {view !== "received" && (
              <div className="card-foot">
                <span className="muted">{o.createdByName ? `Tạo bởi ${o.createdByName}` : ""}</span>
                <button className="btn primary small" onClick={(e) => { e.stopPropagation(); nav(`/orders/${o.id}?receive=1`); }}>
                  <Icon name="box" size={16} /> {view === "partial" ? "Nhận tiếp" : "Nhận hàng"}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </Page>
  );
}
