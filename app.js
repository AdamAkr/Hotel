// ==================== DATA MANAGEMENT ====================
// Ensure XLSX is loaded
function ensureXLSX() {
    return new Promise((resolve) => {
        if (window.XLSX) {
            resolve();
        } else {
            const script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';
            script.onload = () => resolve();
            script.onerror = () => {
                console.error('Failed to load XLSX library');
                resolve(); // Still resolve to continue
            };
            document.head.appendChild(script);
        }
    });
}

let hotelData = {
    rooms: [],
    guests: [],
    orders: [],
    priceHistory: [],
    settings: {
        hotelName: 'My Hotel',
        currency: 'USD',
        currencySymbol: '$',
        taxRate: 0,
        totalRooms: 20,
        serviceItems: [
            { id: 1, name: 'Food Delivery', price: 15 },
            { id: 2, name: 'Laundry Service', price: 20 },
            { id: 3, name: 'Room Cleaning', price: 25 },
            { id: 4, name: 'Mini Bar', price: 10 },
            { id: 5, name: 'Spa Service', price: 50 },
        ]
    },
    activities: []
};

let currentUser = {
    name: 'Admin User',
    role: 'admin',
    id: 1
};

let selectedRoom = null;
let charts = {};

// ==================== INITIALIZATION ====================
document.addEventListener('DOMContentLoaded', function() {
    loadDataFromStorage();
    initializeRooms();
    updateCurrentDate();
    loadDashboard();
    setupEventListeners();
    setInterval(updateCurrentDate, 1000);
});

// ==================== EVENT LISTENERS ====================
function setupEventListeners() {
    // Check In Form
    document.getElementById('checkInForm')?.addEventListener('submit', handleCheckIn);
    document.getElementById('checkOutDateTime')?.addEventListener('change', calculateNights);
    document.getElementById('checkInDateTime')?.addEventListener('change', calculateNights);
    document.getElementById('basePrice')?.addEventListener('input', calculateTotalPrice);
    document.getElementById('discount')?.addEventListener('input', calculateTotalPrice);
    document.getElementById('discountType')?.addEventListener('change', calculateTotalPrice);
    document.getElementById('roomSelect')?.addEventListener('change', handleRoomSelection);

    // Room Form
    document.getElementById('roomForm')?.addEventListener('submit', handleRoomSubmit);

    // Order Form
    document.getElementById('orderForm')?.addEventListener('submit', handleOrderSubmit);
}

// ==================== MODAL FUNCTIONS ====================
function openModal(modalId) {
    document.getElementById(modalId).classList.add('active');
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
}

// ==================== NAVIGATION ====================
function switchPage(pageId) {
    // Hide all pages
    document.querySelectorAll('.page-content').forEach(page => {
        page.style.display = 'none';
    });

    // Show selected page
    document.getElementById(pageId).style.display = 'block';

    // Update sidebar active state
    document.querySelectorAll('.sidebar-item').forEach(item => {
        item.classList.remove('active');
    });
    event.target.closest('.sidebar-item').classList.add('active');

    // Update page title
    const titles = {
        'dashboard': 'Dashboard',
        'rooms': 'Room Management',
        'checkIn': 'Guest Check In',
        'checkOut': 'Guest Check Out',
        'history': 'History & Records',
        'reports': 'Reports & Analytics',
        'settings': 'Settings'
    };
    document.getElementById('pageTitle').textContent = titles[pageId] || 'Dashboard';

    // Load page specific data
    if (pageId === 'dashboard') loadDashboard();
    if (pageId === 'rooms') loadRoomsPage();
    if (pageId === 'checkIn') loadCheckInPage();
    if (pageId === 'checkOut') loadCheckOutPage();
    if (pageId === 'history') loadHistoryPage();
    if (pageId === 'reports') loadReportsPage();

    // Close sidebar on mobile
    if (window.innerWidth < 768) {
        document.getElementById('sidebar').classList.add('hidden');
    }
}

function toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('hidden');
}

// ==================== ROOM MANAGEMENT ====================
function initializeRooms() {
    if (hotelData.rooms.length === 0) {
        const roomTypes = ['Single', 'Double', 'Suite', 'Deluxe'];
        let roomNum = 101;
        const prices = { 'Single': 50, 'Double': 75, 'Suite': 150, 'Deluxe': 200 };

        for (let i = 0; i < hotelData.settings.totalRooms; i++) {
            const type = roomTypes[i % roomTypes.length];
            hotelData.rooms.push({
                id: i + 1,
                number: roomNum,
                type: type,
                price: prices[type],
                capacity: type === 'Single' ? 1 : type === 'Double' ? 2 : type === 'Suite' ? 3 : 4,
                status: 'available', // available, occupied, reserved, cleaning
                floor: Math.floor((roomNum - 100) / 10) + 1,
                currentGuest: null,
                description: `Comfortable ${type} room with modern amenities`
            });
            roomNum++;
        }
    }
    saveDataToStorage();
}

function openRoomModal(roomId = null) {
    if (roomId) {
        const room = hotelData.rooms.find(r => r.id === roomId);
        document.getElementById('roomNumber').value = room.number;
        document.getElementById('roomType').value = room.type.toLowerCase();
        document.getElementById('roomPrice').value = room.price;
        document.getElementById('roomCapacity').value = room.capacity;
        document.getElementById('roomFloor').value = room.floor;
        document.getElementById('roomDescription').value = room.description;
    } else {
        document.getElementById('roomForm').reset();
    }
    openModal('roomModal');
}

function handleRoomSubmit(e) {
    e.preventDefault();
    const roomNumber = document.getElementById('roomNumber').value;
    const roomType = document.getElementById('roomType').value;
    const roomPrice = parseFloat(document.getElementById('roomPrice').value);
    const capacity = parseInt(document.getElementById('roomCapacity').value);
    const floor = parseInt(document.getElementById('roomFloor').value);
    const description = document.getElementById('roomDescription').value;

    let room = hotelData.rooms.find(r => r.number === parseInt(roomNumber));
    
    if (!room) {
        room = {
            id: hotelData.rooms.length + 1,
            number: parseInt(roomNumber),
            type: roomType,
            price: roomPrice,
            capacity: capacity,
            floor: floor,
            status: 'available',
            currentGuest: null,
            description: description
        };
        hotelData.rooms.push(room);
    } else {
        room.type = roomType;
        room.price = roomPrice;
        room.capacity = capacity;
        room.floor = floor;
        room.description = description;
    }

    saveDataToStorage();
    closeModal('roomModal');
    showToast('Room saved successfully!', 'success');
    loadRoomsPage();
}

function loadRoomsPage() {
    displayRooms(hotelData.rooms);
}

function displayRooms(rooms) {
    const grid = document.getElementById('roomsGrid');
    grid.innerHTML = '';

    rooms.forEach(room => {
        const statusColor = {
            'available': 'bg-green-50 border-l-4 border-green-500',
            'occupied': 'bg-red-50 border-l-4 border-red-500',
            'reserved': 'bg-yellow-50 border-l-4 border-yellow-500',
            'cleaning': 'bg-blue-50 border-l-4 border-blue-500'
        }[room.status];

        const statusBadge = {
            'available': 'badge-green',
            'occupied': 'badge-red',
            'reserved': 'badge-yellow',
            'cleaning': 'badge-blue'
        }[room.status];

        const card = document.createElement('div');
        card.className = `room-card ${statusColor} rounded-lg p-6 cursor-pointer hover:shadow-lg transition-all`;
        card.innerHTML = `
            <div class="flex justify-between items-start mb-4">
                <div>
                    <h3 class="text-2xl font-bold text-gray-800">Room ${room.number}</h3>
                    <p class="text-gray-600 text-sm">${room.type} - Floor ${room.floor}</p>
                </div>
                <span class="badge ${statusBadge} capitalize">
                    <i class="fas fa-circle text-xs mr-1"></i>${room.status}
                </span>
            </div>

            <div class="mb-4">
                <p class="text-2xl font-bold text-green-600">${hotelData.settings.currencySymbol}${room.price}</p>
                <p class="text-xs text-gray-500">per night</p>
            </div>

            <div class="mb-4 text-sm">
                <p class="text-gray-600">Capacity: <span class="font-semibold">${room.capacity} guests</span></p>
                ${room.currentGuest ? `<p class="text-gray-600">Guest: <span class="font-semibold">${room.currentGuest.name}</span></p>` : ''}
            </div>

            <div class="flex gap-2">
                <button onclick="openRoomModal(${room.id})" class="btn btn-secondary btn-sm flex-1 text-sm">
                    <i class="fas fa-edit"></i> Edit
                </button>
                <button onclick="viewRoomDetails(${room.id})" class="btn btn-primary btn-sm flex-1 text-sm">
                    <i class="fas fa-info-circle"></i> Details
                </button>
            </div>
        `;
        grid.appendChild(card);
    });
}

function filterRooms(filter) {
    if (filter === 'all') {
        displayRooms(hotelData.rooms);
    } else {
        displayRooms(hotelData.rooms.filter(r => r.status === filter));
    }
}

// ==================== CHECK IN ====================
function loadCheckInPage() {
    populateAvailableRooms();
    populateRoomSelectDropdown();
}

function populateAvailableRooms() {
    const availableRooms = hotelData.rooms.filter(r => r.status === 'available');
    const list = document.getElementById('availableRoomsList');
    list.innerHTML = '';

    if (availableRooms.length === 0) {
        list.innerHTML = '<p class="text-gray-500 text-center py-4">No available rooms</p>';
        return;
    }

    availableRooms.forEach(room => {
        const div = document.createElement('div');
        div.className = 'p-3 bg-green-50 border-l-4 border-green-500 rounded cursor-pointer hover:bg-green-100 transition';
        div.onclick = () => {
            document.getElementById('roomSelect').value = room.id;
            handleRoomSelection();
        };
        div.innerHTML = `
            <p class="font-semibold">Room ${room.number}</p>
            <p class="text-sm text-gray-600">${room.type} - ${hotelData.settings.currencySymbol}${room.price}/night</p>
        `;
        list.appendChild(div);
    });
}

function populateRoomSelectDropdown() {
    const availableRooms = hotelData.rooms.filter(r => r.status === 'available');
    const select = document.getElementById('roomSelect');
    select.innerHTML = '<option value="">Select a room</option>';

    availableRooms.forEach(room => {
        const option = document.createElement('option');
        option.value = room.id;
        option.textContent = `Room ${room.number} (${room.type}) - ${hotelData.settings.currencySymbol}${room.price}/night`;
        select.appendChild(option);
    });
}

function handleRoomSelection() {
    const roomId = parseInt(document.getElementById('roomSelect').value);
    const room = hotelData.rooms.find(r => r.id === roomId);
    
    if (room) {
        document.getElementById('roomTypeDisplay').value = room.type;
        document.getElementById('basePrice').value = room.price;
        calculateTotalPrice();
    }
}

function calculateNights() {
    const checkIn = document.getElementById('checkInDateTime').value;
    const checkOut = document.getElementById('checkOutDateTime').value;

    if (!checkIn || !checkOut) return;

    const checkInDate = new Date(checkIn);
    const checkOutDate = new Date(checkOut);

    if (checkOutDate <= checkInDate) {
        showToast('Check out date must be after check in date', 'error');
        return;
    }

    const nights = Math.ceil((checkOutDate - checkInDate) / (1000 * 60 * 60 * 24));
    document.getElementById('nightsCount').textContent = nights;
    calculateTotalPrice();
}

function calculateTotalPrice() {
    const basePrice = parseFloat(document.getElementById('basePrice').value) || 0;
    const discount = parseFloat(document.getElementById('discount').value) || 0;
    const discountType = document.getElementById('discountType').value;
    const nights = parseInt(document.getElementById('nightsCount').textContent) || 1;

    let finalPrice = basePrice;

    if (discountType === 'percentage') {
        finalPrice = basePrice - (basePrice * discount / 100);
    } else {
        finalPrice = basePrice - discount;
    }

    finalPrice = Math.max(0, finalPrice);
    document.getElementById('finalNightPrice').textContent = hotelData.settings.currencySymbol + finalPrice.toFixed(2);
    document.getElementById('totalStayPrice').textContent = hotelData.settings.currencySymbol + (finalPrice * nights).toFixed(2);
}

function handleCheckIn(e) {
    e.preventDefault();

    const roomId = parseInt(document.getElementById('roomSelect').value);
    const room = hotelData.rooms.find(r => r.id === roomId);

    if (!room || room.status !== 'available') {
        showToast('Selected room is not available', 'error');
        return;
    }

    const guest = {
        id: Math.random().toString(36).substr(2, 9),
        name: document.getElementById('guestName').value,
        phone: document.getElementById('guestPhone').value,
        nationality: document.getElementById('guestNationality').value,
        idType: document.getElementById('idType').value,
        idNumber: document.getElementById('idNumber').value,
        email: document.getElementById('guestEmail').value,
        numGuests: parseInt(document.getElementById('numGuests').value),
        checkIn: document.getElementById('checkInDateTime').value,
        checkOut: document.getElementById('checkOutDateTime').value,
        basePrice: parseFloat(document.getElementById('basePrice').value),
        discount: parseFloat(document.getElementById('discount').value),
        discountType: document.getElementById('discountType').value,
        orders: [],
        totalSpent: 0
    };

    room.status = 'occupied';
    room.currentGuest = {
        name: guest.name,
        id: guest.id
    };

    hotelData.guests.push(guest);
    addActivity(`Guest ${guest.name} checked in to Room ${room.number}`);
    saveDataToStorage();

    showToast(`Guest ${guest.name} checked in successfully!`, 'success');
    document.getElementById('checkInForm').reset();
    loadCheckInPage();
}

// ==================== CHECK OUT ====================
function loadCheckOutPage() {
    populateOccupiedRooms();
}

function populateOccupiedRooms() {
    const occupiedRooms = hotelData.rooms.filter(r => r.status === 'occupied' && r.currentGuest);
    const list = document.getElementById('occupiedRoomsList');
    list.innerHTML = '';

    if (occupiedRooms.length === 0) {
        list.innerHTML = '<p class="text-gray-500 text-center py-4">No occupied rooms</p>';
        return;
    }

    occupiedRooms.forEach(room => {
        const div = document.createElement('div');
        div.className = 'p-3 bg-red-50 border-l-4 border-red-500 rounded cursor-pointer hover:bg-red-100 transition';
        div.onclick = () => loadCheckOutForm(room.id);
        div.innerHTML = `
            <p class="font-semibold">Room ${room.number}</p>
            <p class="text-sm text-gray-600">${room.currentGuest.name}</p>
        `;
        list.appendChild(div);
    });
}

function loadCheckOutForm(roomId) {
    const room = hotelData.rooms.find(r => r.id === roomId);
    const guest = hotelData.guests.find(g => g.id === room.currentGuest.id);

    if (!room || !guest) return;

    const checkInDate = new Date(guest.checkIn);
    const checkOutDate = new Date(guest.checkOut);
    const nights = Math.ceil((checkOutDate - checkInDate) / (1000 * 60 * 60 * 24));

    let finalPrice = guest.basePrice;
    if (guest.discountType === 'percentage') {
        finalPrice = guest.basePrice - (guest.basePrice * guest.discount / 100);
    } else {
        finalPrice = guest.basePrice - guest.discount;
    }

    const roomCharges = finalPrice * nights;
    const orderTotal = guest.orders.reduce((sum, order) => sum + (order.price * order.quantity), 0);
    const subtotal = roomCharges + orderTotal;
    const tax = subtotal * (hotelData.settings.taxRate / 100);
    const grandTotal = subtotal + tax;

    const orderItems = guest.orders.map(order => `
        <tr>
            <td>${order.name}</td>
            <td>${order.quantity}</td>
            <td>${hotelData.settings.currencySymbol}${(order.price * order.quantity).toFixed(2)}</td>
        </tr>
    `).join('');

    const content = document.getElementById('checkOutContent');
    content.innerHTML = `
        <div class="mb-6">
            <h4 class="text-lg font-bold text-gray-800 mb-4">Guest Information</h4>
            <div class="grid grid-cols-2 gap-4 mb-4">
                <div>
                    <p class="text-sm text-gray-500">Guest Name</p>
                    <p class="font-semibold">${guest.name}</p>
                </div>
                <div>
                    <p class="text-sm text-gray-500">Room Number</p>
                    <p class="font-semibold">Room ${room.number}</p>
                </div>
                <div>
                    <p class="text-sm text-gray-500">Check In</p>
                    <p class="font-semibold">${new Date(guest.checkIn).toLocaleString()}</p>
                </div>
                <div>
                    <p class="text-sm text-gray-500">Check Out</p>
                    <div class="flex items-center gap-2">
                        <input type="datetime-local" id="checkoutDateModify" value="${new Date(guest.checkOut).toISOString().slice(0, 16)}" class="px-3 py-2 border border-gray-300 rounded text-sm font-semibold" onchange="modifyCheckoutDate(${roomId}, this.value)">
                        <span class="text-xs text-gray-500">(Click to modify)</span>
                    </div>
                </div>
            </div>
            <div class="bg-blue-50 p-3 rounded border-l-4 border-blue-500 text-sm text-gray-700 mb-6">
                <i class="fas fa-info-circle text-blue-500 mr-2"></i>
                Modify the checkout date if the guest requests an extended or shortened stay.
            </div>
        </div>

        <div class="mb-6">
            <h4 class="text-lg font-bold text-gray-800 mb-4">Orders & Services During Stay</h4>
            <div class="bg-blue-50 p-4 rounded-lg mb-4 border-l-4 border-blue-500">
                <p class="text-sm text-gray-600 mb-3">Add food, drinks, or services to the guest's bill:</p>
                <button onclick="openCheckoutOrderModal(${roomId})" class="btn btn-primary btn-sm">
                    <i class="fas fa-plus"></i> Add Order/Service
                </button>
            </div>
            ${guest.orders.length > 0 ? `
                <div class="bg-white p-4 rounded-lg border-l-4 border-green-500">
                    <p class="text-sm font-semibold text-gray-700 mb-3">Current Orders:</p>
                    ${guest.orders.map((order, idx) => `
                        <div class="flex justify-between items-center mb-2 pb-2 border-b border-gray-200">
                            <div>
                                <p class="font-semibold text-gray-800">${order.name}</p>
                                <p class="text-xs text-gray-500">Qty: ${order.quantity}</p>
                            </div>
                            <div class="flex items-center gap-2">
                                <p class="font-bold text-green-600">${hotelData.settings.currencySymbol}${(order.price * order.quantity).toFixed(2)}</p>
                                <button onclick="removeOrder(${roomId}, '${order.id}')" class="btn btn-danger btn-xs" title="Delete this order">
                                    <i class="fas fa-trash"></i>
                                </button>
                            </div>
                        </div>
                    `).join('')}
                    <div class="pt-2 border-t-2 border-gray-300">
                        <p class="text-right font-bold">Orders Total: <span class="text-green-600">${hotelData.settings.currencySymbol}${orderTotal.toFixed(2)}</span></p>
                    </div>
                </div>
            ` : `
                <div class="bg-gray-50 p-4 rounded-lg border-l-4 border-gray-300">
                    <p class="text-sm text-gray-600">No orders added yet</p>
                </div>
            `}
        </div>

        <div class="mb-6">
            <h4 class="text-lg font-bold text-gray-800 mb-4">Invoice Summary</h4>
            <div class="table-responsive mb-4">
                <table class="w-full text-sm">
                    <thead>
                        <tr class="border-b-2 border-gray-300">
                            <th class="text-left">Description</th>
                            <th class="text-right">Amount</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr class="border-b border-gray-200">
                            <td>Room Charges (${nights} nights @ ${hotelData.settings.currencySymbol}${finalPrice.toFixed(2)}/night)</td>
                            <td class="text-right">${hotelData.settings.currencySymbol}${roomCharges.toFixed(2)}</td>
                        </tr>
                        ${guest.orders.length > 0 ? `
                            <tr class="border-b border-gray-200">
                                <td colspan="2" class="pt-3 pb-1">
                                    <p class="font-semibold text-sm">Orders & Services:</p>
                                </td>
                            </tr>
                            ${orderItems}
                        ` : ''}
                        <tr class="border-b-2 border-gray-300">
                            <td class="pt-3 font-semibold">Subtotal</td>
                            <td class="text-right pt-3 font-semibold">${hotelData.settings.currencySymbol}${subtotal.toFixed(2)}</td>
                        </tr>
                        ${hotelData.settings.taxRate > 0 ? `
                            <tr class="border-b border-gray-200">
                                <td>Tax (${hotelData.settings.taxRate}%)</td>
                                <td class="text-right">${hotelData.settings.currencySymbol}${tax.toFixed(2)}</td>
                            </tr>
                        ` : ''}
                        <tr class="bg-green-50">
                            <td class="py-3 font-bold text-lg">GRAND TOTAL</td>
                            <td class="text-right py-3 font-bold text-lg text-green-600">${hotelData.settings.currencySymbol}${grandTotal.toFixed(2)}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>

        <div class="flex gap-4">
            <button onclick="confirmCheckOut(${roomId}, ${grandTotal})" class="btn btn-success flex-1">
                <i class="fas fa-check"></i> Confirm Checkout
            </button>
            <button onclick="printInvoice('${guest.name}', '${room.number}', ${nights}, ${roomCharges}, ${orderTotal}, ${tax}, ${grandTotal})" class="btn btn-secondary flex-1">
                <i class="fas fa-print"></i> Print Invoice
            </button>
        </div>
    `;
}

function confirmCheckOut(roomId, amount) {
    const room = hotelData.rooms.find(r => r.id === roomId);
    const guest = hotelData.guests.find(g => g.id === room.currentGuest.id);

    if (!room || !guest) return;

    guest.totalSpent = amount;
    guest.checkedOutAt = new Date().toISOString();

    room.status = 'available';
    room.currentGuest = null;

    addActivity(`Guest ${guest.name} checked out from Room ${room.number} - Amount: ${hotelData.settings.currencySymbol}${amount.toFixed(2)}`);
    saveDataToStorage();

    showToast('Guest checked out successfully!', 'success');
    loadCheckOutPage();
}

function printInvoice(guestName, roomNumber, nights, roomCharges, orderTotal, tax, total) {
    const printWindow = window.open('', '', 'height=600,width=800');
    printWindow.document.write(`
        <html>
            <head>
                <title>Invoice - ${guestName}</title>
                <style>
                    body { font-family: Arial, sans-serif; padding: 20px; }
                    .header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #333; padding-bottom: 10px; }
                    .header h1 { margin: 0; color: #667eea; }
                    .info { margin-bottom: 20px; display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
                    .invoice-section { margin-bottom: 20px; }
                    table { width: 100%; border-collapse: collapse; }
                    th, td { padding: 10px; text-align: left; border-bottom: 1px solid #ddd; }
                    th { background: #667eea; color: white; }
                    .total-row { font-weight: bold; background: #f0f0f0; }
                    .grand-total { font-size: 1.2em; background: #e8f5e9; color: #2e7d32; }
                    .footer { text-align: center; margin-top: 30px; font-size: 0.9em; color: #666; }
                </style>
            </head>
            <body>
                <div class="header">
                    <h1>Hotel Invoice</h1>
                    <p>Invoice Date: ${new Date().toLocaleString()}</p>
                </div>

                <div class="info">
                    <div>
                        <p><strong>Guest Name:</strong> ${guestName}</p>
                        <p><strong>Room Number:</strong> ${roomNumber}</p>
                    </div>
                    <div>
                        <p><strong>Nights:</strong> ${nights}</p>
                        <p><strong>Check Out Date:</strong> ${new Date().toLocaleDateString()}</p>
                    </div>
                </div>

                <div class="invoice-section">
                    <table>
                        <tr class="total-row">
                            <td>Room Charges</td>
                            <td style="text-align: right;">${hotelData.settings.currencySymbol}${roomCharges.toFixed(2)}</td>
                        </tr>
                        ${orderTotal > 0 ? `
                            <tr class="total-row">
                                <td>Orders & Services</td>
                                <td style="text-align: right;">${hotelData.settings.currencySymbol}${orderTotal.toFixed(2)}</td>
                            </tr>
                        ` : ''}
                        ${tax > 0 ? `
                            <tr>
                                <td>Tax</td>
                                <td style="text-align: right;">${hotelData.settings.currencySymbol}${tax.toFixed(2)}</td>
                            </tr>
                        ` : ''}
                        <tr class="grand-total">
                            <td>TOTAL</td>
                            <td style="text-align: right;">${hotelData.settings.currencySymbol}${total.toFixed(2)}</td>
                        </tr>
                    </table>
                </div>

                <div class="footer">
                    <p>Thank you for staying with us! We hope to see you again soon.</p>
                    <p>Powered by HotelPro Management System</p>
                </div>
            </body>
        </html>
    `);
    printWindow.document.close();
    printWindow.print();
}

// ==================== HISTORY & RECORDS ====================
function loadHistoryPage() {
    displayHistoryRecords(hotelData.guests);
}

function searchHistory() {
    const name = document.getElementById('searchName').value.toLowerCase();
    const id = document.getElementById('searchID').value.toLowerCase();

    let results = hotelData.guests;

    if (name) {
        results = results.filter(g => g.name.toLowerCase().includes(name));
    }

    if (id) {
        results = results.filter(g => g.idNumber.toLowerCase().includes(id) || g.phone.includes(id));
    }

    displayHistoryRecords(results);
}

function displayHistoryRecords(guests) {
    const table = document.getElementById('historyTable');
    table.innerHTML = '';

    if (guests.length === 0) {
        table.innerHTML = '<tr><td colspan="6" class="text-center text-gray-500 py-8">No records found</td></tr>';
        return;
    }

    guests.forEach(guest => {
        const checkIn = new Date(guest.checkIn).toLocaleDateString();
        const checkOut = new Date(guest.checkOut).toLocaleDateString();
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${guest.name}</td>
            <td>Room ${hotelData.rooms.find(r => r.currentGuest?.id === guest.id)?.number || 'N/A'}</td>
            <td>${checkIn}</td>
            <td>${checkOut}</td>
            <td>${hotelData.settings.currencySymbol}${guest.totalSpent ? guest.totalSpent.toFixed(2) : '0.00'}</td>
            <td>
                <button onclick="viewGuestDetails('${guest.id}')" class="btn btn-primary btn-sm">
                    <i class="fas fa-eye"></i> View
                </button>
            </td>
        `;
        table.appendChild(row);
    });
}

function viewGuestDetails(guestId) {
    const guest = hotelData.guests.find(g => g.id === guestId);
    if (!guest) return;

    const orders = guest.orders.map(order => `
        <div class="p-3 bg-white border-l-4 border-blue-500 rounded mb-2">
            <p class="font-semibold">${order.name}</p>
            <p class="text-sm text-gray-600">Qty: ${order.quantity} × ${hotelData.settings.currencySymbol}${order.price.toFixed(2)} = ${hotelData.settings.currencySymbol}${(order.quantity * order.price).toFixed(2)}</p>
        </div>
    `).join('');

    alert(`
Guest: ${guest.name}
Phone: ${guest.phone}
Email: ${guest.email}
ID Type: ${guest.idType}
ID Number: ${guest.idNumber}
Check In: ${new Date(guest.checkIn).toLocaleString()}
Check Out: ${new Date(guest.checkOut).toLocaleString()}
Total Spent: ${hotelData.settings.currencySymbol}${guest.totalSpent?.toFixed(2) || '0.00'}
    `);
}

// ==================== REPORTS ====================
function loadReportsPage() {
    updateReportsStats();
    updateReportCharts();
}

function updateReportsStats() {
    // Only count guests who have checked out and have totalSpent
    const checkedOutGuests = hotelData.guests.filter(g => g.totalSpent && g.totalSpent > 0);
    const totalRevenue = checkedOutGuests.reduce((sum, g) => sum + (g.totalSpent || 0), 0);
    const totalGuests = checkedOutGuests.length;
    const occupiedRooms = hotelData.rooms.filter(r => r.status === 'occupied').length;
    const occupancyRate = hotelData.rooms.length > 0 ? ((occupiedRooms / hotelData.rooms.length) * 100).toFixed(1) : 0;
    const avgRoomPrice = totalGuests > 0 ? (totalRevenue / totalGuests) : 0;

    document.getElementById('totalRevenueReport').textContent = `${hotelData.settings.currencySymbol}${totalRevenue.toFixed(2)}`;
    document.getElementById('totalGuestsReport').textContent = totalGuests;
    document.getElementById('occupancyRateReport').textContent = `${occupancyRate}%`;
    document.getElementById('avgRoomPriceReport').textContent = `${hotelData.settings.currencySymbol}${avgRoomPrice.toFixed(2)}`;

    populateRoomReportTable();
}

function updateReportCharts() {
    // Monthly Revenue Chart
    updateMonthlyRevenueChart();
    
    // Top Rooms Chart
    updateTopRoomsChart();
}

function updateMonthlyRevenueChart() {
    const ctx = document.getElementById('monthlyRevenueChart');
    if (!ctx) return;

    const monthlyData = new Array(12).fill(0);
    hotelData.guests.forEach(guest => {
        if (guest.totalSpent && guest.totalSpent > 0) {
            const date = new Date(guest.checkedOutAt || guest.checkOut);
            monthlyData[date.getMonth()] += guest.totalSpent || 0;
        }
    });

    if (charts.monthlyRevenue) charts.monthlyRevenue.destroy();
    
    charts.monthlyRevenue = new Chart(ctx, {
        type: 'line',
        data: {
            labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
            datasets: [{
                label: 'Monthly Revenue',
                data: monthlyData,
                borderColor: '#667eea',
                backgroundColor: 'rgba(102, 126, 234, 0.1)',
                tension: 0.4,
                fill: true,
                pointBackgroundColor: '#667eea',
                pointBorderColor: '#fff',
                pointBorderWidth: 2,
                pointRadius: 5,
                pointHoverRadius: 7
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: true,
                    labels: { font: { size: 12 }, padding: 20 }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { callback: function(value) { return '$' + value; } }
                }
            }
        }
    });
}

function updateTopRoomsChart() {
    const ctx = document.getElementById('topRoomsChart');
    if (!ctx) return;

    const roomRevenue = {};
    hotelData.rooms.forEach(room => {
        roomRevenue[room.number] = 0;
    });

    hotelData.guests.forEach(guest => {
        if (guest.totalSpent && guest.totalSpent > 0) {
            const room = hotelData.rooms.find(r => r.id === guest.roomId);
            if (room) {
                roomRevenue[room.number] = (roomRevenue[room.number] || 0) + (guest.totalSpent || 0);
            }
        }
    });

    const sorted = Object.entries(roomRevenue)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);

    if (charts.topRooms) charts.topRooms.destroy();

    charts.topRooms = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: sorted.map(r => `Room ${r[0]}`),
            datasets: [{
                label: 'Revenue',
                data: sorted.map(r => r[1]),
                backgroundColor: ['#667eea', '#764ba2', '#f093fb', '#4facfe', '#00f2fe'],
                borderRadius: 8,
                borderSkipped: false
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            indexAxis: 'y',
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: {
                    ticks: { callback: function(value) { return '$' + value; } }
                }
            }
        }
    });
}

function populateRoomReportTable() {
    const table = document.getElementById('roomReportTable');
    table.innerHTML = '';

    hotelData.rooms.forEach(room => {
        const guestStays = hotelData.guests.filter(g => g.id === room.currentGuest?.id);
        const revenue = guestStays.reduce((sum, g) => sum + (g.totalSpent || 0), 0);

        const row = document.createElement('tr');
        row.innerHTML = `
            <td>Room ${room.number}</td>
            <td>${room.type}</td>
            <td>${room.currentGuest?.name || 'None'}</td>
            <td>${guestStays.length}</td>
            <td>${hotelData.settings.currencySymbol}${revenue.toFixed(2)}</td>
            <td>4.5/5</td>
        `;
        table.appendChild(row);
    });
}

// ==================== DASHBOARD ====================
function loadDashboard() {
    updateDashboardStats();
    updateDashboardCharts();
    updateRecentActivities();
}

function updateDashboardStats() {
    const availableRooms = hotelData.rooms.filter(r => r.status === 'available').length;
    const occupiedRooms = hotelData.rooms.filter(r => r.status === 'occupied').length;
    const totalIncome = hotelData.guests.reduce((sum, g) => sum + (g.totalSpent || 0), 0);
    const guestCount = hotelData.guests.filter(g => {
        const checkIn = new Date(g.checkIn);
        const today = new Date();
        return checkIn.toDateString() === today.toDateString();
    }).length;

    document.getElementById('availableRoomsCount').textContent = availableRooms;
    document.getElementById('occupiedRoomsCount').textContent = occupiedRooms;
    document.getElementById('totalIncomeCount').textContent = hotelData.settings.currencySymbol + totalIncome.toFixed(2);
    document.getElementById('guestsTodayCount').textContent = guestCount;
}

function updateDashboardCharts() {
    updateDailyIncomeChart();
    updateRoomStatusChart();
}

function updateDailyIncomeChart() {
    const ctx = document.getElementById('dailyIncomeChart');
    if (!ctx) return;

    const dailyData = {};
    for (let i = 6; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        dailyData[date.toLocaleDateString()] = 0;
    }

    hotelData.guests.forEach(guest => {
        const date = new Date(guest.checkedOutAt || guest.checkOut).toLocaleDateString();
        if (dailyData.hasOwnProperty(date)) {
            dailyData[date] += guest.totalSpent || 0;
        }
    });

    if (charts.dailyIncome) charts.dailyIncome.destroy();

    charts.dailyIncome = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: Object.keys(dailyData),
            datasets: [{
                label: 'Daily Income',
                data: Object.values(dailyData),
                backgroundColor: '#667eea',
                borderRadius: 8,
                borderSkipped: false
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { callback: function(value) { return '$' + value; } }
                }
            }
        }
    });
}

function updateRoomStatusChart() {
    const ctx = document.getElementById('roomStatusChart');
    if (!ctx) return;

    const available = hotelData.rooms.filter(r => r.status === 'available').length;
    const occupied = hotelData.rooms.filter(r => r.status === 'occupied').length;
    const reserved = hotelData.rooms.filter(r => r.status === 'reserved').length;
    const cleaning = hotelData.rooms.filter(r => r.status === 'cleaning').length;

    if (charts.roomStatus) charts.roomStatus.destroy();

    charts.roomStatus = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Available', 'Occupied', 'Reserved', 'Cleaning'],
            datasets: [{
                data: [available, occupied, reserved, cleaning],
                backgroundColor: ['#10b981', '#ef4444', '#f59e0b', '#3b82f6'],
                borderColor: '#fff',
                borderWidth: 3
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { padding: 15, font: { size: 12 } }
                }
            }
        }
    });
}

function updateRecentActivities() {
    const table = document.getElementById('recentActivitiesTable');
    table.innerHTML = '';

    const recentActs = hotelData.activities.slice(-10).reverse();

    if (recentActs.length === 0) {
        table.innerHTML = '<tr><td colspan="5" class="text-center text-gray-500 py-8">No recent activities</td></tr>';
        return;
    }

    recentActs.forEach(activity => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${activity.guestName || activity.description}</td>
            <td>${activity.roomNumber || '-'}</td>
            <td>${activity.action}</td>
            <td>${new Date(activity.timestamp).toLocaleTimeString()}</td>
            <td>${activity.amount || '-'}</td>
        `;
        table.appendChild(row);
    });
}

// ==================== SETTINGS ====================
function saveSettings() {
    hotelData.settings.hotelName = document.getElementById('hotelName').value;
    hotelData.settings.currency = document.getElementById('currency').value;
    hotelData.settings.taxRate = parseFloat(document.getElementById('taxRate').value);

    const currencySymbols = { 'USD': '$', 'EUR': '€', 'GBP': '£', 'EGP': 'ج.م' };
    hotelData.settings.currencySymbol = currencySymbols[hotelData.settings.currency];

    saveDataToStorage();
    showToast('Settings saved successfully!', 'success');
}

function addServiceItem() {
    const name = prompt('Enter service item name:');
    const price = prompt('Enter price:');

    if (name && price) {
        hotelData.settings.serviceItems.push({
            id: hotelData.settings.serviceItems.length + 1,
            name: name,
            price: parseFloat(price)
        });
        saveDataToStorage();
        showToast('Service item added!', 'success');
    }
}

// ==================== UTILITY FUNCTIONS ====================
function updateCurrentDate() {
    const date = new Date();
    const options = { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
    document.getElementById('currentDate').textContent = date.toLocaleDateString('en-US', options);
}

function addActivity(description, roomNumber = null, action = 'action', amount = null, guestName = null) {
    hotelData.activities.push({
        description: description,
        roomNumber: roomNumber,
        action: action,
        amount: amount,
        guestName: guestName,
        timestamp: new Date().toISOString()
    });

    if (hotelData.activities.length > 100) {
        hotelData.activities = hotelData.activities.slice(-100);
    }

    saveDataToStorage();
}

function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast alert alert-${type}`;
    toast.innerHTML = `
        <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
        <span>${message}</span>
    `;
    document.body.appendChild(toast);

    setTimeout(() => {
        toast.remove();
    }, 3000);
}

function logout() {
    if (confirm('Are you sure you want to logout?')) {
        alert('Logged out successfully!');
        location.reload();
    }
}

// ==================== STORAGE ====================
function saveDataToStorage() {
    try {
        localStorage.setItem('hotelData', JSON.stringify(hotelData));
    } catch (e) {
        console.error('Error saving data:', e);
    }
}

function loadDataFromStorage() {
    try {
        const stored = localStorage.getItem('hotelData');
        if (stored) {
            hotelData = JSON.parse(stored);
        }
    } catch (e) {
        console.error('Error loading data:', e);
    }
}

// ==================== ORDER MANAGEMENT ====================
function handleOrderSubmit(e) {
    e.preventDefault();

    const order = {
        id: Math.random().toString(36).substr(2, 9),
        name: document.getElementById('orderItem').value,
        quantity: parseInt(document.getElementById('orderQuantity').value),
        price: parseFloat(document.getElementById('orderPrice').value),
        notes: document.getElementById('orderNotes').value,
        timestamp: new Date().toISOString()
    };

    if (selectedRoom) {
        const guest = hotelData.guests.find(g => g.id === selectedRoom.currentGuest.id);
        if (guest) {
            guest.orders.push(order);
            saveDataToStorage();
            showToast('Order added successfully!', 'success');
            closeModal('orderModal');
            // Reload the checkout form to display the newly added order
            setTimeout(() => loadCheckOutForm(selectedRoom.id), 300);
        }
    }
}

function viewRoomDetails(roomId) {
    const room = hotelData.rooms.find(r => r.id === roomId);
    if (!room) return;

    selectedRoom = room;

    // Populate order dropdown
    const select = document.getElementById('orderItem');
    select.innerHTML = '';
    hotelData.settings.serviceItems.forEach(item => {
        const option = document.createElement('option');
        option.value = item.name;
        option.textContent = `${item.name} - ${hotelData.settings.currencySymbol}${item.price.toFixed(2)}`;
        select.appendChild(option);

        document.getElementById('orderPrice').value = item.price;
    });

    openModal('roomModal');
}

// New function for adding orders during checkout
function openCheckoutOrderModal(roomId) {
    const room = hotelData.rooms.find(r => r.id === roomId);
    if (!room || !room.currentGuest) return;

    selectedRoom = room;

    // Show order modal with service items
    const select = document.getElementById('orderItem');
    select.innerHTML = '<option value="">Select a service item</option>';
    
    hotelData.settings.serviceItems.forEach(item => {
        const option = document.createElement('option');
        option.value = item.name;
        option.textContent = `${item.name} - ${hotelData.settings.currencySymbol}${item.price.toFixed(2)}`;
        select.appendChild(option);
    });

    // Set first item as default
    if (hotelData.settings.serviceItems.length > 0) {
        select.value = hotelData.settings.serviceItems[0].name;
        document.getElementById('orderPrice').value = hotelData.settings.serviceItems[0].price;
    }

    document.getElementById('orderQuantity').value = 1;
    document.getElementById('orderNotes').value = '';

    openModal('orderModal');
}

// Function to modify checkout date and recalculate pricing
function modifyCheckoutDate(roomId, newDateString) {
    const room = hotelData.rooms.find(r => r.id === roomId);
    const guest = hotelData.guests.find(g => g.id === room.currentGuest.id);

    if (!room || !guest) return;

    const newCheckOutDate = new Date(newDateString);
    const checkInDate = new Date(guest.checkIn);

    // Validate: checkout date must be after check-in date
    if (newCheckOutDate <= checkInDate) {
        showToast('Checkout date must be after check-in date!', 'error');
        document.getElementById('checkoutDateModify').value = new Date(guest.checkOut).toISOString().slice(0, 16);
        return;
    }

    // Update the guest's checkout date
    guest.checkOut = newCheckOutDate.toISOString();
    saveDataToStorage();

    // Reload the checkout form with updated pricing
    loadCheckOutForm(roomId);
    showToast(`Checkout date updated! New total will be calculated.`, 'success');
}

// Function to remove an accidentally added order
function removeOrder(roomId, orderId) {
    const room = hotelData.rooms.find(r => r.id === roomId);
    const guest = hotelData.guests.find(g => g.id === room.currentGuest.id);

    if (!room || !guest) return;

    const orderIndex = guest.orders.findIndex(o => o.id === orderId);
    if (orderIndex === -1) return;

    const orderName = guest.orders[orderIndex].name;
    guest.orders.splice(orderIndex, 1);
    saveDataToStorage();

    // Reload the checkout form with updated totals
    loadCheckOutForm(roomId);
    showToast(`"${orderName}" removed from order!`, 'success');
}

// ==================== EXPORT FUNCTIONALITY ====================
function getDateRange(period) {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let startDate;

    switch(period) {
        case 'daily':
            startDate = new Date(today);
            break;
        case 'weekly':
            startDate = new Date(today);
            startDate.setDate(startDate.getDate() - 7);
            break;
        case 'monthly':
            startDate = new Date(today);
            startDate.setMonth(startDate.getMonth() - 1);
            break;
        case 'yearly':
            startDate = new Date(today);
            startDate.setFullYear(startDate.getFullYear() - 1);
            break;
        default:
            startDate = new Date(0);
    }

    return { startDate, endDate: now };
}

function filterDataByDateRange(startDate, endDate) {
    const filteredGuests = hotelData.guests.filter(guest => {
        const checkedOutDate = guest.checkedOutAt ? new Date(guest.checkedOutAt) : new Date(guest.checkOut);
        return checkedOutDate >= startDate && checkedOutDate <= endDate;
    });

    const filteredActivities = hotelData.activities.filter(activity => {
        const activityDate = new Date(activity.timestamp);
        return activityDate >= startDate && activityDate <= endDate;
    });

    return { filteredGuests, filteredActivities };
}

function createStyledWorkbook(period, startDate, endDate, filteredGuests, filteredActivities) {
    const wb = XLSX.utils.book_new();

    // Sheet 1: Summary Dashboard
    const summaryData = [
        [`${hotelData.settings.hotelName} - ${period.toUpperCase()} Report`],
        [],
        ["Report Period", `${startDate.toLocaleDateString()} to ${endDate.toLocaleDateString()}`],
        ["Generated On", new Date().toLocaleString()],
        [],
        ["SUMMARY METRICS"],
        ["Total Guests", filteredGuests.length],
        ["Total Revenue", `${hotelData.settings.currencySymbol}${filteredGuests.reduce((sum, g) => sum + (g.totalSpent || 0), 0).toFixed(2)}`],
        ["Average Stay Value", `${hotelData.settings.currencySymbol}${(filteredGuests.reduce((sum, g) => sum + (g.totalSpent || 0), 0) / Math.max(filteredGuests.length, 1)).toFixed(2)}`],
        ["Total Orders", filteredGuests.reduce((sum, g) => sum + g.orders.length, 0)],
    ];

    const summaryWs = XLSX.utils.aoa_to_sheet(summaryData);
    summaryWs['!cols'] = [{ wch: 25 }, { wch: 35 }];
    XLSX.utils.book_append_sheet(wb, summaryWs, "Summary");

    // Sheet 2: Guest Details
    const guestHeaders = ["Guest Name", "Phone", "Email", "Room", "Check-In", "Check-Out", "Nights", "Total Spent", "Discount", "Orders"];
    const guestData = [guestHeaders];

    filteredGuests.forEach((guest) => {
        const room = hotelData.rooms.find(r => r.id === guest.roomId);
        const roomNumber = room ? room.number : 'N/A';
        const nights = Math.ceil((new Date(guest.checkOut) - new Date(guest.checkIn)) / (1000 * 60 * 60 * 24));
        const orderCount = guest.orders.length;
        const discountText = guest.discountType === 'percentage' ? `${guest.discount}%` : `${hotelData.settings.currencySymbol}${guest.discount}`;

        guestData.push([
            guest.name,
            guest.phone,
            guest.email,
            roomNumber,
            new Date(guest.checkIn).toLocaleString(),
            new Date(guest.checkOut).toLocaleString(),
            nights,
            `${hotelData.settings.currencySymbol}${(guest.totalSpent || 0).toFixed(2)}`,
            discountText,
            orderCount
        ]);
    });

    const guestWs = XLSX.utils.aoa_to_sheet(guestData);
    guestWs['!cols'] = [{ wch: 18 }, { wch: 14 }, { wch: 20 }, { wch: 8 }, { wch: 20 }, { wch: 20 }, { wch: 8 }, { wch: 14 }, { wch: 12 }, { wch: 8 }];
    XLSX.utils.book_append_sheet(wb, guestWs, "Guest Details");

    // Sheet 3: Orders Summary
    const allOrders = filteredGuests.flatMap(g => g.orders.map(o => ({ ...o, guestName: g.name })));
    const orderHeaders = ["Guest Name", "Order Item", "Quantity", "Unit Price", "Total Amount"];
    const orderData = [orderHeaders];

    if (allOrders.length > 0) {
        const totalOrderRevenue = allOrders.reduce((sum, o) => sum + (o.price * o.quantity), 0);

        allOrders.forEach((order) => {
            const total = order.price * order.quantity;
            orderData.push([
                order.guestName,
                order.name,
                order.quantity,
                `${hotelData.settings.currencySymbol}${order.price.toFixed(2)}`,
                `${hotelData.settings.currencySymbol}${total.toFixed(2)}`
            ]);
        });

        // Add total row
        orderData.push([
            "",
            "TOTAL ORDERS REVENUE",
            "",
            "",
            `${hotelData.settings.currencySymbol}${totalOrderRevenue.toFixed(2)}`
        ]);
    } else {
        orderData.push(["No orders in this period"]);
    }

    const orderWs = XLSX.utils.aoa_to_sheet(orderData);
    orderWs['!cols'] = [{ wch: 18 }, { wch: 20 }, { wch: 10 }, { wch: 12 }, { wch: 14 }];
    XLSX.utils.book_append_sheet(wb, orderWs, "Orders");

    // Sheet 4: Activities Log
    const activityHeaders = ["Date & Time", "Description", "Action", "Room", "Guest Name", "Amount"];
    const activityData = [activityHeaders];

    filteredActivities.forEach((activity) => {
        const timestamp = new Date(activity.timestamp).toLocaleString();
        const room = activity.roomNumber || '-';
        const guestName = activity.guestName || '-';
        const amount = activity.amount ? `${hotelData.settings.currencySymbol}${activity.amount.toFixed(2)}` : '-';

        activityData.push([
            timestamp,
            activity.description,
            activity.action,
            room,
            guestName,
            amount
        ]);
    });

    const activityWs = XLSX.utils.aoa_to_sheet(activityData);
    activityWs['!cols'] = [{ wch: 22 }, { wch: 35 }, { wch: 15 }, { wch: 8 }, { wch: 18 }, { wch: 14 }];
    XLSX.utils.book_append_sheet(wb, activityWs, "Activities");

    return wb;
}

function exportData(period) {
    ensureXLSX().then(() => {
        try {
            if (!window.XLSX) {
                showToast('Error: Excel library loading. Please try again in 2 seconds.', 'error');
                return;
            }

            const { startDate, endDate } = getDateRange(period);
            const { filteredGuests, filteredActivities } = filterDataByDateRange(startDate, endDate);

            if (filteredGuests.length === 0 && filteredActivities.length === 0) {
                showToast('No data available for this period.', 'warning');
            }

            const wb = createStyledWorkbook(period, startDate, endDate, filteredGuests, filteredActivities);
            const filename = `${hotelData.settings.hotelName}-${period}-export-${new Date().toISOString().split('T')[0]}.xlsx`;

            XLSX.writeFile(wb, filename);
            showToast(`${period.charAt(0).toUpperCase() + period.slice(1)} export downloaded successfully!`, 'success');
        } catch (error) {
            console.error('Export error:', error);
            showToast('Error exporting data: ' + error.message, 'error');
        }
    });
}

function exportAllData() {
    ensureXLSX().then(() => {
        try {
            if (!window.XLSX) {
                showToast('Error: Excel library loading. Please try again in 2 seconds.', 'error');
                return;
            }

            const allStartDate = new Date(0);
            const allEndDate = new Date();
            const wb = createStyledWorkbook('all-time', allStartDate, allEndDate, hotelData.guests, hotelData.activities);
            const filename = `${hotelData.settings.hotelName}-complete-export-${new Date().toISOString().split('T')[0]}.xlsx`;

            XLSX.writeFile(wb, filename);
            showToast('Complete data export downloaded successfully!', 'success');
        } catch (error) {
            console.error('Export error:', error);
            showToast('Error exporting data: ' + error.message, 'error');
        }
    });
}
