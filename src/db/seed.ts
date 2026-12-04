import type { FleetDatabaseSnapshot } from '../types/fleet';
import { SELF_DRIVER_ID } from '../utils/drivers';
import { getLocalDateString } from '../utils/time';

function daysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return getLocalDateString(d);
}

export function createSeedDatabase(): FleetDatabaseSnapshot {
  const today = daysAgo(0);
  const yesterday = daysAgo(1);
  const twoDaysAgo = daysAgo(2);
  const fiveDaysAgo = daysAgo(5);

  const d1 = '11111111-1111-4111-8111-111111111101';
  const d2 = '11111111-1111-4111-8111-111111111102';
  const d3 = '11111111-1111-4111-8111-111111111103';

  return {
    crane_logs: [
      {
        id: '22222222-2222-4222-8222-222222222201',
        created_at: new Date(Date.now() - 86_400_000 * 2).toISOString(),
        is_synced: false,
        date: twoDaysAgo,
        mode: 'range',
        start_time: '08:00 ص',
        end_time: '04:30 م',
        duration_hours: 8.5,
        notes: 'رفع كمرات خرسانية — موقع العاشر من رمضان',
      },
      {
        id: '22222222-2222-4222-8222-222222222202',
        created_at: new Date(Date.now() - 86_400_000).toISOString(),
        is_synced: false,
        date: yesterday,
        mode: 'range',
        start_time: '08:00 م',
        end_time: '02:30 ص',
        duration_hours: 6.5,
        notes: 'وردية ليلية — تركيب أعمدة إنارة',
      },
      {
        id: '22222222-2222-4222-8222-222222222203',
        created_at: new Date().toISOString(),
        is_synced: false,
        date: today,
        mode: 'direct',
        start_time: null,
        end_time: null,
        duration_hours: 5,
        notes: 'تنزيل معدات ومولدات كهرباء',
      },
    ],
    drivers: [
      {
        id: d1,
        created_at: new Date(Date.now() - 86_400_000 * 15).toISOString(),
        is_synced: false,
        name: 'أحمد محمود',
        phone: '01012345678',
        pay_type: 'daily',
        rate: 450,
        is_active: true,
      },
      {
        id: d2,
        created_at: new Date(Date.now() - 86_400_000 * 12).toISOString(),
        is_synced: false,
        name: 'مصطفى السيد',
        phone: '01198765432',
        pay_type: 'hourly',
        rate: 65,
        is_active: true,
      },
      {
        id: d3,
        created_at: new Date(Date.now() - 86_400_000 * 20).toISOString(),
        is_synced: false,
        name: 'خالد عبد الرحمن',
        phone: '01245678901',
        pay_type: 'daily',
        rate: 400,
        is_active: false,
      },
    ],
    truck_shifts: [
      {
        id: '33333333-3333-4333-8333-333333333301',
        created_at: new Date(Date.now() - 86_400_000 * 2).toISOString(),
        is_synced: false,
        date: twoDaysAgo,
        shift_type: 'day',
        driver_id: d3,
        start_time: '08:00 ص',
        end_time: '02:00 م',
        truck_hours: 6,
        driver_hours: 6,
      },
      {
        id: '33333333-3333-4333-8333-333333333302',
        created_at: new Date(Date.now() - 86_400_000 * 2 + 3600_000).toISOString(),
        is_synced: false,
        date: twoDaysAgo,
        shift_type: 'evening',
        driver_id: d1,
        start_time: '04:00 م',
        end_time: '12:00 ص',
        truck_hours: 8,
        driver_hours: 8,
      },
      {
        id: '33333333-3333-4333-8333-333333333303',
        created_at: new Date(Date.now() - 86_400_000).toISOString(),
        is_synced: false,
        date: yesterday,
        shift_type: 'day',
        driver_id: d1,
        start_time: '08:00 ص',
        end_time: '04:00 م',
        truck_hours: 8,
        driver_hours: 8,
      },
      {
        id: '33333333-3333-4333-8333-333333333304',
        created_at: new Date(Date.now() - 86_400_000 + 3600_000).toISOString(),
        is_synced: false,
        date: yesterday,
        shift_type: 'evening',
        driver_id: SELF_DRIVER_ID,
        start_time: '05:00 م',
        end_time: '12:00 ص',
        truck_hours: 7,
        driver_hours: 7,
      },
      {
        id: '33333333-3333-4333-8333-333333333305',
        created_at: new Date().toISOString(),
        is_synced: false,
        date: today,
        shift_type: 'day',
        driver_id: d1,
        start_time: '08:00 ص',
        end_time: '04:00 م',
        truck_hours: 8,
        driver_hours: 8,
      },
    ],
    fuel_logs: [
      {
        id: '44444444-4444-4444-8444-444444444401',
        created_at: new Date(Date.now() - 86_400_000 * 5).toISOString(),
        is_synced: false,
        date: fiveDaysAgo,
        liters: 50,
        cost: 675,
        odometer: 144850,
        notes: 'تفويل كامل — محطة وطنية',
      },
      {
        id: '44444444-4444-4444-8444-444444444402',
        created_at: new Date(Date.now() - 86_400_000).toISOString(),
        is_synced: false,
        date: yesterday,
        liters: 48,
        cost: 648,
        odometer: 145260,
        notes: 'تفويل طريق السويس',
      },
    ],
    oil_changes: [
      {
        id: '55555555-5555-4555-8555-555555555501',
        created_at: new Date(Date.now() - 86_400_000 * 14).toISOString(),
        is_synced: false,
        date: daysAgo(14),
        oil_type: 'زيت 5,000 كم (15W-40)',
        filter_changed: true,
        current_km: 140500,
        next_due_km: 145500,
        cost: 1350,
        notes: 'تغيير زيت وفلتر زيت وجاز',
      },
    ],
    active_crane_timer: null,
    truck_default_driver_id: d1,
    last_truck_auto_date: today,
  };
}
