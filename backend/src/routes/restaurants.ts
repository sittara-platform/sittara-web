import { Request, Response, Router } from 'express';
import { supabaseAdmin } from '../config/supabase.js';
import { authMiddleware, optionalAuthMiddleware } from '../middleware/auth.js';

const router = Router();

/**
 * GET /api/restaurants
 * Get all restaurants with optional filters
 */
router.get('/', optionalAuthMiddleware, async (req: Request, res: Response) => {
    try {
        const {
            search,
            zone,
            cuisine,
            priceRange,
            isOpen,
            hasOffers,
            lat,
            lng,
            radius = 10,
            limit = 20,
            offset = 0
        } = req.query;

        let query = supabaseAdmin
            .from('restaurants')
            .select('*', { count: 'exact' })
            .eq('is_active', true)
            .order('created_at', { ascending: false });

        // Apply filters
        if (search && typeof search === 'string') {
            query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%,cuisine_type.ilike.%${search}%`);
        }

        if (zone && zone !== 'Todos' && typeof zone === 'string') {
            query = query.eq('zone', zone);
        }

        if (cuisine && cuisine !== 'Todos' && typeof cuisine === 'string') {
            query = query.eq('cuisine_type', cuisine);
        }

        if (priceRange && typeof priceRange === 'string') {
            query = query.eq('price_range', priceRange);
        }

        // Geolocation Filter (Simple Bounding Box approx)
        if (lat && lng) {
            const latitude = parseFloat(lat as string);
            const longitude = parseFloat(lng as string);
            const rad = parseFloat(radius as string);

            // ~1 degree of latitude is approx 111km
            const latDelta = rad / 111;
            // ~1 degree of longitude varies, but at typical latitudes:
            const lngDelta = rad / (111 * Math.cos(latitude * (Math.PI / 180)));

            query = query
                .gte('latitude', latitude - latDelta)
                .lte('latitude', latitude + latDelta)
                .gte('longitude', longitude - lngDelta)
                .lte('longitude', longitude + lngDelta);
        }

        // Pagination
        query = query.range(Number(offset), Number(offset) + Number(limit) - 1);

        const { data: restaurants, error, count } = await query;

        if (error) {
            console.error('Error fetching restaurants:', error);
            res.status(500).json({
                success: false,
                error: 'Error fetching restaurants',
            });
            return;
        }

        res.json({
            success: true,
            data: restaurants,
            total: count,
            limit: Number(limit),
            offset: Number(offset),
        });
    } catch (error) {
        console.error('Restaurants route error:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
        });
    }
});

/**
 * GET /api/restaurants/featured
 * Get featured restaurants (high rating)
 */
router.get('/featured', async (req: Request, res: Response) => {
    try {
        const { data: restaurants, error } = await supabaseAdmin
            .from('restaurants')
            .select('*')
            .eq('is_active', true)
            .order('created_at', { ascending: false })
            .limit(10);

        if (error) {
            console.error('Error fetching featured restaurants:', error);
            res.status(500).json({
                success: false,
                error: 'Error fetching featured restaurants',
            });
            return;
        }

        res.json({
            success: true,
            data: restaurants,
        });
    } catch (error) {
        console.error('Featured restaurants error:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
        });
    }
});

/**
 * GET /api/restaurants/:id
 * Get restaurant details
 */
router.get('/:id', async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        const { data: restaurant, error } = await supabaseAdmin
            .from('restaurants')
            .select(`
        *,
        tables (id, number, capacity, status),
        offers (*)
      `)
            .eq('id', id)
            .single();

        if (error || !restaurant) {
            res.status(404).json({
                success: false,
                error: 'Restaurant not found',
            });
            return;
        }

        // Get reviews separately with user info
        const { data: reviews } = await supabaseAdmin
            .from('reviews')
            .select(`
        *,
        users (id, name, avatar_url)
      `)
            .eq('restaurant_id', id)
            .order('created_at', { ascending: false });

        const restaurantWithReviews = {
            ...restaurant,
            reviews_list: reviews || [],
            average_rating: reviews && reviews.length > 0
                ? reviews.reduce((sum: number, r: any) => sum + r.rating, 0) / reviews.length
                : 0,
            review_count: reviews ? reviews.length : 0
        };

        res.json({
            success: true,
            data: restaurantWithReviews,
        });
    } catch (error) {
        console.error('Get restaurant error:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
        });
    }
});

/**
 * GET /api/restaurants/:id/tables
 * Get all tables for a restaurant
 */
router.get('/:id/tables', async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        // Fast-fail if id is invalid to avoid 500 server error
        if (!id || id === 'undefined') {
            res.status(400).json({ success: false, error: 'Restaurant ID is required' });
            return;
        }

        const { data: tables, error: tablesError } = await supabaseAdmin
            .from('tables')
            .select('*')
            .eq('restaurant_id', id)
            .order('number', { ascending: true });

        if (tablesError) {
            console.error('Error fetching tables:', tablesError);
            res.status(500).json({ success: false, error: 'Error fetching tables' });
            return;
        }

        // Get today's reservations to find current/next occupant
        const today = new Date().toISOString().split('T')[0];
        const { data: reservations } = await supabaseAdmin
            .from('reservations')
            .select(`
                *,
                users (id, name, email, phone)
            `)
            .eq('restaurant_id', id)
            .eq('date', today)
            .not('status', 'in', '("cancelled", "no_show")')
            .order('time', { ascending: true });

        // Map tables to include reservation status
        const tablesWithReservations = tables.map(table => {
            const tableId = table.id;

            // Find reservations that include this table (either via table_id or table_ids array)
            const tableReservations = reservations?.filter(r =>
                r.table_id === tableId || (r.table_ids && r.table_ids.includes(tableId))
            ) || [];

            const now = new Date();
            const currentTime = now.getHours().toString().padStart(2, '0') + ':' + now.getMinutes().toString().padStart(2, '0');

            // Current: Seated or arrived, or confirmed and time has passed
            const current = tableReservations.find(r =>
                ['seated', 'arrived'].includes(r.status) ||
                (r.status === 'confirmed' && r.time <= currentTime)
            );

            // Next: The one immediately after current or the first upcoming one
            const next = tableReservations.find(r =>
                r.time > currentTime && r.status !== 'completed' && r.id !== current?.id
            );

            return {
                ...table,
                currentReservation: current ? {
                    customerName: current.users?.name || 'Cliente',
                    time: current.time,
                    guests: current.guest_count,
                    arrivedAt: current.arrived_at ? new Date(current.arrived_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : undefined,
                    status: current.status
                } : undefined,
                nextReservation: next ? {
                    customerName: next.users?.name || 'Cliente',
                    time: next.time,
                    guests: next.guest_count,
                    status: next.status
                } : undefined
            };
        });

        res.json({
            success: true,
            data: tablesWithReservations,
        });
    } catch (error) {
        console.error('Get tables error:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
        });
    }
});

/**
 * GET /api/restaurants/:id/tables/available
 * Get available tables for a restaurant at a specific date/time
 */
router.get('/:id/tables/available', async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const { date, time, guests } = req.query;

        if (!date || !time || !guests) {
            res.status(400).json({
                success: false,
                error: 'Date, time, and guests are required',
            });
            return;
        }

        const guestCount = parseInt(guests as string);

        // Get ALL active tables for this restaurant
        const { data: tables, error: tablesError } = await supabaseAdmin
            .from('tables')
            .select('*')
            .eq('restaurant_id', id)
            .eq('is_active', true);

        if (tablesError) {
            console.error('Error fetching tables:', tablesError);
            res.status(500).json({ success: false, error: 'Error checking table availability' });
            return;
        }

        // Get reservations for the selected date and time
        const reservationDate = date as string;
        const reservationTime = time as string;

        const { data: reservations, error: reservationsError } = await supabaseAdmin
            .from('reservations')
            .select('table_id, table_ids, status')
            .eq('restaurant_id', id)
            .eq('date', reservationDate)
            .eq('time', reservationTime)
            .not('status', 'in', '("cancelled", "no_show")');

        if (reservationsError) {
            console.error('Error fetching reservations:', reservationsError);
            res.status(500).json({ success: false, error: 'Error checking availability' });
            return;
        }

        // Filter out tables that are already reserved (checking both table_id and table_ids array)
        const reservedTableIds = new Set<string>();
        reservations?.forEach((r: any) => {
            if (r.table_id) reservedTableIds.add(r.table_id);
            if (r.table_ids && Array.isArray(r.table_ids)) {
                r.table_ids.forEach((tid: string) => reservedTableIds.add(tid));
            }
        });

        const availableTables = tables.filter((table: any) => !reservedTableIds.has(table.id));

        res.json({
            success: true,
            data: availableTables,
        });
    } catch (error) {
        console.error('Get available tables error:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
        });
    }
});

/**
 * GET /api/restaurants/:id/timeslots
 * Get available time slots for a specific date
 */
router.get('/:id/timeslots', async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const { date, guests } = req.query;

        if (!date || !guests) {
            res.status(400).json({
                success: false,
                error: 'Date and guests are required',
            });
            return;
        }

        // 1. Fetch restaurant settings and opening_hours
        const { data: restaurant, error: restError } = await supabaseAdmin
            .from('restaurants')
            .select('settings, opening_hours, open_time, close_time')
            .eq('id', id)
            .single();

        if (restError || !restaurant) {
            res.status(404).json({ success: false, error: 'Restaurant not found' });
            return;
        }

        const settings = restaurant.settings || {};
        const openingHours = restaurant.opening_hours || {};

        // 2. Determine opening times for the requested date
        const requestedDate = new Date(date as string + 'T12:00:00');
        const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
        const dayName = dayNames[requestedDate.getDay()];

        let openTime = '12:00';
        let closeTime = '23:00';

        if (openingHours[dayName]) {
            if (openingHours[dayName].closed) {
                console.log(`[TIMESLOTS DEBUG] Restaurant is closed on ${dayName}`);
                res.json({ success: true, data: [] });
                return;
            }
            openTime = openingHours[dayName].open || openTime;
            closeTime = openingHours[dayName].close || closeTime;
        } else if (restaurant.open_time || restaurant.close_time) {
            openTime = (restaurant.open_time || '12:00').substring(0, 5);
            closeTime = (restaurant.close_time || '23:00').substring(0, 5);
        }

        console.log(`[TIMESLOTS DEBUG] Opening hours for ${dayName}: ${openTime} - ${closeTime}`);

        // 3. Generate time slots between open and close (in 30-min increments)
        const allTimeSlots: string[] = [];
        const [openH, openM] = openTime.split(':').map(Number);
        const [closeH, closeM] = closeTime.split(':').map(Number);
        let currentH = openH;
        let currentM = openM;
        const closeMinutes = closeH * 60 + closeM;

        // Handle overnight (e.g. open 19:00, close 02:00)
        const endMinutes = closeMinutes <= (openH * 60 + openM) ? closeMinutes + 24 * 60 : closeMinutes;

        while (currentH * 60 + currentM < endMinutes - 30) { // stop 30min before close
            const slot = `${String(currentH % 24).padStart(2, '0')}:${String(currentM).padStart(2, '0')}`;
            allTimeSlots.push(slot);
            currentM += 30;
            if (currentM >= 60) {
                currentH += 1;
                currentM -= 60;
            }
        }

        console.log(`[TIMESLOTS DEBUG] Total slots generated: ${allTimeSlots.length}`);

        // 4. Check deposits config
        const depositRequired = settings.depositRequired === true;
        const depositHours = Array.isArray(settings.depositHours) ? settings.depositHours : [];
        const depositDays = Array.isArray(settings.depositDays) ? settings.depositDays : [];
        const depositAmount = settings.depositAmount || 0;

        // Deposits only apply if: global flag is on AND (no specific days OR today is a deposit day)
        const isDayForDeposit = depositRequired && (depositDays.length === 0 || depositDays.includes(dayName));

        // 5. Fetch ALL active tables for this restaurant
        const guestCount = parseInt(guests as string);

        const { data: allTables } = await supabaseAdmin
            .from('tables')
            .select('id, number, capacity')
            .eq('restaurant_id', id)
            .eq('is_active', true);

        if (!allTables || allTables.length === 0) {
            console.log(`[TIMESLOTS DEBUG] No active tables found for restaurant ${id}`);
            res.json({ success: true, data: [] });
            return;
        }

        // Get all reservations for this date
        const { data: reservations } = await supabaseAdmin
            .from('reservations')
            .select('time, table_id')
            .eq('restaurant_id', id)
            .eq('date', date as string)
            .not('status', 'in', '("cancelled", "no_show")');

        // 6. Build the final slots with availability + deposit info
        const slotsWithInfo = allTimeSlots.map(slot => {
            const reservationsAtSlot = reservations?.filter((r: any) => r.time === slot) || [];
            const reservedTableIds = reservationsAtSlot.map((r: any) => r.table_id);

            // Available tables at this specific slot
            const availableTablesAtSlot = allTables.filter(t => !reservedTableIds.includes(t.id));

            // Case 1: Direct availability (is there a single table big enough?)
            const directTable = availableTablesAtSlot.find(t => t.capacity >= guestCount);

            // Case 2: Joined availability (can we combine multiple tables?)
            const totalCapacity = availableTablesAtSlot.reduce((sum, t) => sum + t.capacity, 0);
            const canJoin = !directTable && totalCapacity >= guestCount;

            const isAvailable = !!directTable || canJoin;

            // Deposit logic
            const slotRequiresDeposit = isDayForDeposit && depositHours.includes(slot);

            return {
                time: slot,
                available: isAvailable,
                isJoinedTable: canJoin, // New flag for UI
                requiresDeposit: slotRequiresDeposit,
                depositAmount: slotRequiresDeposit ? depositAmount : 0,
                isPeak: depositHours.includes(slot),
            };
        });

        console.log(`[TIMESLOTS DEBUG] Returning ${slotsWithInfo.length} slots (some may have joined tables)`);

        res.json({
            success: true,
            data: slotsWithInfo,
        });
    } catch (error) {
        console.error('Get timeslots error:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
        });
    }
});

/**
 * GET /api/restaurants/:id/availability
 * Get full availability for a date range
 */
router.get('/:id/availability', async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const { startDate, endDate, guests } = req.query;

        if (!startDate || !endDate || !guests) {
            res.status(400).json({
                success: false,
                error: 'startDate, endDate and guests are required',
            });
            return;
        }

        // Get restaurant settings and holidays
        const { data: restaurant, error: restaurantError } = await supabaseAdmin
            .from('restaurants')
            .select('settings, opening_hours, holidays')
            .eq('id', id)
            .single();

        if (restaurantError || !restaurant) {
            res.status(404).json({ success: false, error: 'Restaurant not found' });
            return;
        }

        const settings = restaurant.settings || {};
        const openingHours = restaurant.opening_hours || {};
        const holidays = restaurant.holidays || [];

        // Simplified availability logic: for each day, check if it's a holiday or closed
        const start = new Date(startDate as string);
        const end = new Date(endDate as string);
        const availability = [];

        const guestCount = parseInt(guests as string);
        const { data: tables } = await supabaseAdmin
            .from('tables')
            .select('id')
            .eq('restaurant_id', id)
            .gte('capacity', guestCount)
            .eq('is_active', true);

        const tableIds = tables?.map((t: any) => t.id) || [];

        // Time slots to check
        const timeSlots = ['13:00', '14:00', '15:00', '19:00', '20:00', '21:00'];
        const depositHours = settings.depositHours || ['19:00', '19:30', '20:00', '20:30', '21:00'];

        // Get existing reservations for this date to check availability
        const { data: reservations } = await supabaseAdmin
            .from('reservations')
            .select('date, time, table_id')
            .eq('restaurant_id', id)
            .gte('date', startDate as string)
            .lte('date', endDate as string)
            .not('status', 'in', '("cancelled", "no_show")');

        for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
            const dateStr = d.toISOString().split('T')[0];
            const dayName = d.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();

            const holiday = holidays.find((h: any) => h.date === dateStr);
            const isClosed = holiday?.closed || openingHours[dayName]?.closed;

            if (isClosed) {
                availability.push({
                    date: dateStr,
                    isClosed: true,
                    timeSlots: []
                });
                continue;
            }

            const slots = timeSlots.map(slot => {
                const reservationsAtSlot = reservations?.filter((r: any) => r.date === dateStr && r.time === slot) || [];
                const reservedTableIds = reservationsAtSlot.map((r: any) => r.table_id);
                const isAvailable = tableIds.some(id => !reservedTableIds.includes(id));

                return {
                    time: slot,
                    available: isAvailable,
                    requiresDeposit: depositHours.includes(slot) && settings.depositRequired
                };
            });

            availability.push({
                date: dateStr,
                isClosed: false,
                timeSlots: slots
            });
        }

        res.json({
            success: true,
            data: availability,
        });
    } catch (error) {
        console.error('Get availability error:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
        });
    }
});

/**
 * GET /api/restaurants/:id/menu
 * Get restaurant menu (Flat list and Structured for Mobile)
 */
router.get('/:id/menu', async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        // 1. Fetch categories for this restaurant
        const { data: categories, error: catError } = await supabaseAdmin
            .from('menu_categories')
            .select('*')
            .eq('restaurant_id', id)
            .order('sort_order', { ascending: true });

        // 2. Fetch menu items with optional dietary filters
        const { vegan, vegetarian, glutenFree } = req.query;
        let itemQuery = supabaseAdmin
            .from('menu_items')
            .select('*')
            .eq('restaurant_id', id)
            .eq('is_available', true)
            .order('sort_order', { ascending: true });

        if (vegan === 'true') itemQuery = itemQuery.eq('is_vegan', true);
        if (vegetarian === 'true') itemQuery = itemQuery.eq('is_vegetarian', true);
        if (glutenFree === 'true') itemQuery = itemQuery.eq('is_gluten_free', true);

        const { data: menuItems, error: itemError } = await itemQuery;

        if (catError || itemError) {
            console.error('Error fetching menu:', catError || itemError);
            res.status(500).json({
                success: false,
                error: 'Error al cargar el menú',
                details: catError || itemError
            });
            return;
        }

        // Group items by category logic
        let structuredMenu = [];

        if (categories && categories.length > 0) {
            // Priority: Group by defined categories
            structuredMenu = categories.map(cat => ({
                ...cat,
                items: menuItems?.filter(item =>
                    item.category === cat.name || item.subcategory === cat.name
                ) || []
            }));

            // Add items that didn't match any category
            const categorizedIds = new Set(structuredMenu.flatMap(c => c.items.map((i: any) => i.id)));
            const others = menuItems?.filter(i => !categorizedIds.has(i.id)) || [];
            if (others.length > 0) {
                structuredMenu.push({
                    id: 'others',
                    name: 'Otros',
                    items: others,
                    sort_order: 99,
                    restaurant_id: id,
                    is_active: true,
                    created_at: new Date().toISOString()
                } as any);
            }
        } else if (menuItems && menuItems.length > 0) {
            // Fallback: Group by category string field in menu_items
            const groups: Record<string, any[]> = {};
            menuItems.forEach(item => {
                const catName = item.category || 'Sin Categoría';
                if (!groups[catName]) groups[catName] = [];
                groups[catName].push(item);
            });

            structuredMenu = Object.keys(groups).map(catName => ({
                id: catName,
                name: catName,
                items: groups[catName],
                sort_order: 0,
                is_active: true,
                restaurant_id: id,
                created_at: new Date().toISOString()
            }));
        }

        res.json({
            success: true,
            data: menuItems, // Compatibilidad
            structuredMenu: structuredMenu // Fase 4
        });
    } catch (error) {
        console.error('Get menu error:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
        });
    }
});

/**
 * GET /api/restaurants/:id/menu/highlights
 * Get recommended or new menu items (for showcased items)
 */
router.get('/:id/menu/highlights', async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        const { data: highlights, error } = await supabaseAdmin
            .from('menu_items')
            .select('*')
            .eq('restaurant_id', id)
            .eq('is_available', true)
            .or('is_highlighted.eq.true,is_new.eq.true')
            .limit(10);

        if (error) {
            console.error('Error fetching highlights:', error);
            res.status(500).json({ success: false, error: 'Error fetching featured items' });
            return;
        }

        res.json({ success: true, data: highlights });
    } catch (error) {
        console.error('Highlights error:', error);
        res.status(500).json({ success: false, error: 'Internal server error' });
    }
});


/**
 * GET /api/restaurants/:id/offers
 * Get restaurant active offers
 */
router.get('/:id/offers', async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const today = new Date().toISOString().split('T')[0];

        const { data: offers, error } = await supabaseAdmin
            .from('offers')
            .select('*')
            .eq('restaurant_id', id)
            .eq('is_active', true)
            .lte('start_date', today)
            .gte('end_date', today);

        if (error) {
            console.error('Error fetching offers:', error);
            res.status(500).json({
                success: false,
                error: 'Error fetching offers',
            });
            return;
        }

        res.json({
            success: true,
            data: offers,
        });
    } catch (error) {
        console.error('Get offers error:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
        });
    }
});

/**
 * GET /api/restaurants/:id/admin/reservations
 * Admin route to get all reservations for their restaurant
 */
router.get('/:id/admin/reservations', authMiddleware, async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const { status, date } = req.query;

        // Verify ownership
        const { data: restaurant, error: rError } = await supabaseAdmin
            .from('restaurants')
            .select('owner_id')
            .eq('id', id)
            .single();

        if (rError || !restaurant) {
            return res.status(404).json({ success: false, error: 'Restaurant not found' });
        }

        // Allow owner or super_admin
        if (restaurant.owner_id !== req.user!.id && req.user!.role !== 'super_admin') {
            // Check if user is staff (optional, depending on requirements)
            const { data: staff } = await supabaseAdmin
                .from('restaurant_staff')
                .select('id')
                .eq('restaurant_id', id)
                .eq('user_id', req.user!.id)
                .single();

            if (!staff) {
                return res.status(403).json({ success: false, error: 'Unauthorized access to restaurant bookings' });
            }
        }

        let query = supabaseAdmin
            .from('reservations')
            .select(`
                *,
                users (id, name, email, phone, avatar_url),
                tables (id, number, name)
            `)
            .eq('restaurant_id', id)
            .order('date', { ascending: false })
            .order('time', { ascending: false });

        if (status) {
            query = query.eq('status', status as string);
        }

        if (date) {
            query = query.eq('date', date as string);
        }

        const { data: reservations, error } = await query;

        if (error) {
            console.error('Error fetching admin reservations:', error);
            res.status(500).json({ success: false, error: 'Error fetching reservations' });
            return;
        }

        // Fetch all tables involved in these reservations for multi-table support
        const allTableIds: string[] = [];
        reservations?.forEach((r: any) => {
            if (r.table_id) allTableIds.push(r.table_id);
            if (r.table_ids && Array.isArray(r.table_ids)) {
                r.table_ids.forEach((tid: string) => {
                    if (!allTableIds.includes(tid)) allTableIds.push(tid);
                });
            }
        });

        const { data: allTables } = allTableIds.length > 0
            ? await supabaseAdmin.from('tables').select('id, number, name, capacity').in('id', allTableIds)
            : { data: [] };

        const tableMap = new Map(allTables?.map((t: any) => [t.id, t]));

        const reservationsWithTables = reservations?.map((r: any) => {
            const tableIds = r.table_ids && Array.isArray(r.table_ids) && r.table_ids.length > 0
                ? r.table_ids
                : (r.table_id ? [r.table_id] : []);

            return {
                ...r,
                tables: tableIds.map((tid: string) => tableMap.get(tid)).filter(Boolean)
            };
        });

        res.json({
            success: true,
            data: reservationsWithTables,
        });
    } catch (error) {
        console.error('Admin reservations error:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
        });
    }
});

/**
 * GET /api/restaurants/:id/reservations
 * Alias endpoint for admin reservations (backwards compatibility)
 */
router.get('/:id/reservations', authMiddleware, async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const { status, date } = req.query;

        console.log('[RESERVATIONS DEBUG] Getting reservations for restaurant:', id);

        // Verify ownership
        const { data: restaurant, error: rError } = await supabaseAdmin
            .from('restaurants')
            .select('owner_id')
            .eq('id', id)
            .single();

        if (rError || !restaurant) {
            return res.status(404).json({ success: false, error: 'Restaurant not found' });
        }

        // Allow owner, super_admin, or staff
        if (restaurant.owner_id !== req.user!.id && req.user!.role !== 'super_admin') {
            const { data: staff } = await supabaseAdmin
                .from('restaurant_staff')
                .select('id')
                .eq('restaurant_id', id)
                .eq('user_id', req.user!.id)
                .single();

            if (!staff) {
                return res.status(403).json({ success: false, error: 'Unauthorized access to restaurant bookings' });
            }
        }

        let query = supabaseAdmin
            .from('reservations')
            .select(`
                *,
                users (id, name, email, phone, avatar_url),
                tables (id, number, name)
            `)
            .eq('restaurant_id', id)
            .order('date', { ascending: false })
            .order('time', { ascending: false });

        if (status) {
            query = query.eq('status', status as string);
        }

        if (date) {
            query = query.eq('date', date as string);
        }

        const { data: reservations, error } = await query;

        if (error) {
            console.error('[RESERVATIONS DEBUG] Error fetching reservations:', error);
            res.status(500).json({ success: false, error: 'Error fetching reservations' });
            return;
        }

        // Fetch all tables involved in these reservations for multi-table support
        const allTableIds: string[] = [];
        reservations?.forEach((r: any) => {
            if (r.table_id) allTableIds.push(r.table_id);
            if (r.table_ids && Array.isArray(r.table_ids)) {
                r.table_ids.forEach((tid: string) => {
                    if (!allTableIds.includes(tid)) allTableIds.push(tid);
                });
            }
        });

        const { data: allTables } = allTableIds.length > 0
            ? await supabaseAdmin.from('tables').select('id, number, name, capacity').in('id', allTableIds)
            : { data: [] };

        const tableMap = new Map(allTables?.map((t: any) => [t.id, t]));

        const reservationsWithTables = reservations?.map((r: any) => {
            const tableIds = r.table_ids && Array.isArray(r.table_ids) && r.table_ids.length > 0
                ? r.table_ids
                : (r.table_id ? [r.table_id] : []);

            return {
                ...r,
                tables: tableIds.map((tid: string) => tableMap.get(tid)).filter(Boolean)
            };
        });

        console.log('[RESERVATIONS DEBUG] Found reservations:', reservationsWithTables?.length || 0);

        res.json({
            success: true,
            data: reservationsWithTables || [],
        });
    } catch (error) {
        console.error('Restaurant reservations error:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
        });
    }
});

/**
 * PATCH /api/restaurants/:id/admin/settings
 * Admin route to update restaurant settings
 */
router.patch('/:id/admin/settings', authMiddleware, async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
        const updates = req.body;

        // Verify ownership
        const { data: restaurant, error: rError } = await supabaseAdmin
            .from('restaurants')
            .select('owner_id')
            .eq('id', id)
            .single();

        if (rError || !restaurant) {
            return res.status(404).json({ success: false, error: 'Restaurant not found' });
        }

        if (restaurant.owner_id !== req.user!.id && req.user!.role !== 'super_admin') {
            return res.status(403).json({ success: false, error: 'Unauthorized to modify restaurant settings' });
        }

        // Whitelist allowed update fields
        const allowedFields = [
            'name', 'description', 'address', 'phone', 'email', 'website',
            'instagram', 'facebook', 'cuisine_type', 'zone', 'price_range',
            'image_url', 'is_active', 'open_time', 'close_time',
            'opening_hours', 'settings', 'holidays', 'latitude', 'longitude'
        ];

        const filteredUpdates: any = {};
        Object.keys(updates).forEach(key => {
            if (allowedFields.includes(key)) {
                filteredUpdates[key] = updates[key];
            }
        });

        if (Object.keys(filteredUpdates).length === 0) {
            return res.status(400).json({ success: false, error: 'No valid fields provided for update' });
        }

        // Update restaurant
        const { data: updatedRestaurant, error: updateError } = await supabaseAdmin
            .from('restaurants')
            .update(filteredUpdates)
            .eq('id', id)
            .select()
            .single();

        if (updateError) {
            console.error('Error updating restaurant settings:', updateError);
            res.status(500).json({ success: false, error: 'Error updating restaurant settings' });
            return;
        }

        res.json({
            success: true,
            data: updatedRestaurant,
            message: 'Restaurant settings updated successfully',
        });
    } catch (error) {
        console.error('Admin settings update error:', error);
        res.status(500).json({
            success: false,
            error: 'Internal server error',
        });
    }
});

export default router;
