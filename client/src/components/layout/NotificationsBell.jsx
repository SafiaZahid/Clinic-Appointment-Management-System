import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Icon from "../ui/Icon";
import { notificationsApi } from "../../api/endpoints";
import { timeAgo } from "../../utils/format";
import { useAuth } from "../../context/AuthContext";

const ICONS = {
  appointment_requested: "calendar",
  appointment_approved: "check-circle",
  appointment_rejected: "x-circle",
  appointment_cancelled: "x-circle",
  appointment_reminder: "clock",
  record_added: "file-text",
  followup_reminder: "heart",
  system: "info",
};

export default function NotificationsBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const wrapRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const res = await notificationsApi.list();
      setItems(res.notifications);
      setUnread(res.unreadCount);
    } catch (_) {
      /* the bell is non-essential; stay quiet on failure */
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const target = (n) => {
    if (n.type === "record_added") return "/patient/records";
    if (user.role === "doctor") return "/doctor/appointments";
    return "/patient/appointments";
  };

  const openItem = async (n) => {
    setOpen(false);
    if (!n.isRead) {
      setItems((list) => list.map((x) => (x._id === n._id ? { ...x, isRead: true } : x)));
      setUnread((u) => Math.max(0, u - 1));
      notificationsApi.read(n._id).catch(() => {});
    }
    navigate(target(n));
  };

  const markAll = async () => {
    setItems((list) => list.map((x) => ({ ...x, isRead: true })));
    setUnread(0);
    notificationsApi.readAll().catch(() => load());
  };

  return (
    <div className="bell-wrap" ref={wrapRef}>
      <button
        className="btn btn-ghost btn-icon"
        onClick={() => {
          setOpen((o) => !o);
          if (!open) load();
        }}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        aria-expanded={open}
        aria-haspopup="true"
      >
        <Icon name="bell" size={20} />
        {unread > 0 && <span className="bell-dot">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <div className="notif-pop">
          <div className="notif-head">
            <span>Notifications</span>
            {unread > 0 && (
              <button className="btn btn-ghost btn-sm" onClick={markAll}>
                Mark all read
              </button>
            )}
          </div>
          <div className="notif-list">
            {items.length === 0 ? (
              <div className="empty" style={{ padding: "32px 16px" }}>
                <span className="empty-ic" style={{ width: 52, height: 52 }}>
                  <Icon name="bell" size={22} />
                </span>
                <p>You're all caught up.</p>
              </div>
            ) : (
              items.map((n) => (
                <button key={n._id} className={`notif-item ${n.isRead ? "" : "unread"}`} onClick={() => openItem(n)}>
                  <span className="n-ic">
                    <Icon name={ICONS[n.type] || "info"} size={17} />
                  </span>
                  <span>
                    <div className="n-title">{n.title}</div>
                    <div className="n-msg">{n.message}</div>
                    <div className="n-time">{timeAgo(n.createdAt)}</div>
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
