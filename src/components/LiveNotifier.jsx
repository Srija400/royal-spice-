import { useEffect } from 'react';
import { io } from 'socket.io-client';

import { useAuth } from '../context/AuthContext';
import { SOCKET_URL, token } from '../utils/api';
import { toast } from './Toaster';

// =====================================================
// LIVE NOTIFIER
// One socket per logged-in user. Turns server events into
// toaster alerts for customer, admin, delivery & super admin.
// Also fires window events so pages can refresh their data:
//   royal-orders-refresh, royal-delivery-refresh
// =====================================================

const CUSTOMER_STATUS = {
  PLACED: {
    type: 'success',
    title: 'Order Placed',
    message: orderId => `Order #${orderId} has been placed.`
  },
  ACCEPTED: {
    type: 'success',
    title: 'Order Accepted ✅',
    message: orderId =>
      `Great news! Order #${orderId} has been accepted by Royal Spice.`
  },
  PREPARING: {
    type: 'info',
    title: 'Preparing Your Food 👨‍🍳',
    message: orderId => `Our chefs are preparing order #${orderId}.`
  },
  READY: {
    type: 'info',
    title: 'Order Ready 📦',
    message: orderId => `Order #${orderId} is ready.`
  },
  OUT_FOR_DELIVERY: {
    type: 'info',
    title: 'Out for Delivery 🛵',
    message: orderId => `Order #${orderId} is on its way to you.`
  },
  DELIVERED: {
    type: 'success',
    title: 'Order Delivered 🎉',
    message: orderId => `Order #${orderId} has been delivered. Enjoy your meal!`
  },
  CANCELLED: {
    type: 'error',
    title: 'Order Cancelled',
    message: orderId => `Sorry, order #${orderId} has been cancelled.`
  }
};

const fireRefresh = name => window.dispatchEvent(new Event(name));

export default function LiveNotifier() {
  const { user } = useAuth();

  const userId = user?.id;
  const role = user?.role;

  useEffect(() => {
    if (!userId || !role) return undefined;

    const authToken = token();

    if (!authToken) return undefined;

    const socket = io(SOCKET_URL, {
      auth: { token: authToken },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1500
    });

    socket.on('connect_error', error => {
      console.warn('Live notifications unavailable:', error.message);
    });

    // ---------------- CUSTOMER ----------------
    if (role === 'user') {
      socket.on('order:status', update => {
        const config = CUSTOMER_STATUS[update.status];

        if (!config) return;

        toast[config.type](config.message(update.orderId), {
          title: config.title,
          action: 'Track Order',
          to: `/track-order?orderId=${update.orderId}`,
          duration: 6500
        });

        localStorage.setItem('royalSpiceLastOrder', String(update.orderId));

        if (['DELIVERED', 'CANCELLED'].includes(update.status)) {
          localStorage.removeItem('royalSpiceTrackOrderActive');
          window.dispatchEvent(new Event('royal-order-delivered'));
        }

        fireRefresh('royal-orders-refresh');
      });

      socket.on('bulk:approved', update => {
        toast.success(`Bulk order #${update.id} approved. Naanga ungala seekiram contact pannuvom.`, { title: 'Bulk Order Approved' });
        fireRefresh('royal-bulk-refresh');
      });

      socket.on('delivery:accepted', update => {
        toast.info(
          `${update.deliveryPerson || 'A delivery partner'} accepted your order #${update.orderId}${
            update.deliveryPhone ? ` · ${update.deliveryPhone}` : ''
          }`,
          {
            title: 'Delivery Partner Assigned 🛵',
            action: 'Track Order',
            to: `/track-order?orderId=${update.orderId}`,
            duration: 7000
          }
        );

        fireRefresh('royal-orders-refresh');
      });

      socket.on('delivery:gps-started', update => {
        toast.info(
          `${update.deliveryPerson || 'Your delivery partner'} started live tracking for order #${update.orderId}.`,
          {
            title: 'Live Tracking Started 📍',
            action: 'Open Live Map',
            to: `/track-order?orderId=${update.orderId}`,
            duration: 7000
          }
        );
      });
    }

    if (role !== 'user') {
      socket.on('bulk:new', u => {
        toast.info(`1 new bulk order #${u.id} (${u.guests} guests)`, { title: 'Bulk Order 🔔', duration: 8000 });
        fireRefresh(role === 'delivery' ? 'royal-delivery-refresh' : 'royal-orders-refresh');
      });
    }
    if (role === 'delivery') {
      socket.on('order:new', u => {
        toast.info(u.message, { title: 'New Order 🔔', duration: 7000 });
        fireRefresh('royal-delivery-refresh');
      });
    }

    // ---------------- ADMIN ----------------
    if (role === 'admin') {
      socket.on('order:new', update => {
        toast.info(update.message || `New order #${update.orderId}`, {
          title: 'New Order 🔔',
          duration: 6000
        });

        fireRefresh('royal-orders-refresh');
      });
    }

    // ---------------- DELIVERY ----------------
    if (role === 'delivery') {
      socket.on('delivery:new-order', update => {
        toast.info(
          update.message || `New delivery order #${update.orderId} is available`,
          {
            title: 'New Delivery Order 🛵',
            duration: 7000
          }
        );

        fireRefresh('royal-delivery-refresh');
      });

      socket.on('delivery:order-taken', () => {
        fireRefresh('royal-delivery-refresh');
      });
    }

    // ---------------- SUPER ADMIN ----------------
    if (role === 'super_admin') {
      socket.on('order:new', update => {
        toast.info(update.message || `New order #${update.orderId}`, {
          title: 'New Order 🔔'
        });

        fireRefresh('royal-orders-refresh');
      });

      socket.on('delivery:accepted', update => {
        toast.info(
          `${update.deliveryPerson || 'Delivery partner'} accepted order #${update.orderId}.`,
          { title: 'Delivery Accepted 🛵', duration: 6000 }
        );
      });

      socket.on('delivery:gps-started', update => {
        toast.success(
          `${update.deliveryPerson || 'Delivery partner'} started GPS for order #${update.orderId}${
            update.mode === 'DEMO' ? ' (demo GPS)' : ''
          }.`,
          { title: 'Live GPS Started 📍', duration: 6000 }
        );
      });

      socket.on('delivery:completed', update => {
        toast.success(`Order #${update.orderId} was delivered.`, {
          title: 'Delivery Completed 🎉'
        });
      });

      socket.on('order:status', update => {
        if (update.status === 'OUT_FOR_DELIVERY') {
          toast.info(`Order #${update.orderId} sent for delivery.`, {
            title: 'Out for Delivery'
          });
        }
      });
    }

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [userId, role]);

  return null;
}
