// ================= UTILITIES =================

// Theme Toggle
function initThemeToggle() {
  const themeToggle = document.getElementById('themeToggle');
  const themeIcon = themeToggle?.querySelector('i');

  // Load saved theme
  const savedTheme = localStorage.getItem('theme') || 'light';
  document.body.classList.toggle('dark-theme', savedTheme === 'dark');
  updateThemeIcon(themeIcon, savedTheme);

  themeToggle?.addEventListener('click', () => {
    const isDark = document.body.classList.toggle('dark-theme');
    const theme = isDark ? 'dark' : 'light';
    localStorage.setItem('theme', theme);
    updateThemeIcon(themeIcon, theme);
  });
}

function updateThemeIcon(icon, theme) {
  if (icon) {
    icon.className = theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
  }
}

// Toast Notifications
function showToast(message, type = 'success', title = '') {
  const toastContainer = document.getElementById('toastContainer');
  if (!toastContainer) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;

  const icons = {
    success: 'fas fa-check-circle',
    error: 'fas fa-exclamation-circle',
    warning: 'fas fa-exclamation-triangle',
    info: 'fas fa-info-circle'
  };

  toast.innerHTML = `
    <div class="toast-icon">
      <i class="${icons[type] || icons.info}"></i>
    </div>
    <div class="toast-content">
      ${title ? `<div class="toast-title">${title}</div>` : ''}
      <div class="toast-message">${message}</div>
    </div>
    <button class="toast-close" onclick="this.parentElement.remove()">
      <i class="fas fa-times"></i>
    </button>
  `;

  toastContainer.appendChild(toast);

  // Auto remove after 5 seconds
  setTimeout(() => {
    if (toast.parentElement) {
      toast.style.animation = 'fadeOut 0.3s ease-out';
      setTimeout(() => toast.remove(), 300);
    }
  }, 5000);
}

// API Helper
async function apiRequest(url, options = {}) {
  try {
    const response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      ...options
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error('API request failed:', error);
    showToast('An error occurred while communicating with the server', 'error', 'Connection Error');
    throw error;
  }
}

// Form Validation
function validateForm(formData, rules) {
  const errors = [];

  for (const [field, value] of Object.entries(formData)) {
    const rule = rules[field];
    if (!rule) continue;

    if (rule.required && (!value || value.toString().trim() === '')) {
      errors.push(`${field.charAt(0).toUpperCase() + field.slice(1)} is required`);
    }

    if (rule.minLength && value && value.length < rule.minLength) {
      errors.push(`${field.charAt(0).toUpperCase() + field.slice(1)} must be at least ${rule.minLength} characters`);
    }

    if (rule.pattern && value && !rule.pattern.test(value)) {
      errors.push(rule.message || `Invalid ${field}`);
    }
  }

  return errors;
}

// ================= VEHICLES =================
const vehicleForm = document.getElementById("vehicleForm");
const vehicleList = document.getElementById("vehicleList");

let vehicles = [];

// Vehicle CRUD Operations
async function deleteVehicle(id) {
  const vehicle = vehicles.find(v => v.id === id);
  if (!vehicle) return;

  // Check for references in other tables
  const hasDrivers = drivers.some(d => d.vehicle === vehicle.plate);
  const hasInsurance = insurances.some(i => i.vehicle === vehicle.plate);
  const hasMaintenance = maintenanceRecords.some(m => m.vehicle === vehicle.plate);
  const hasFuelLogs = fuelLogs.some(f => f.vehicle === vehicle.plate);

  if (hasDrivers || hasInsurance || hasMaintenance || hasFuelLogs) {
    let message = 'Cannot delete vehicle because it has associated records:\n';
    if (hasDrivers) message += '• Driver assignments\n';
    if (hasInsurance) message += '• Insurance records\n';
    if (hasMaintenance) message += '• Maintenance records\n';
    if (hasFuelLogs) message += '• Fuel logs\n';
    message += '\nPlease delete these records first or reassign them to another vehicle.';

    showToast(message, 'error', 'Cannot Delete Vehicle');
    return;
  }

  if (!confirm('Are you sure you want to delete this vehicle?')) return;

  try {
    await apiRequest(`/api/vehicles/${id}`, { method: 'DELETE' });
    showToast('Vehicle deleted successfully', 'success');
    await refreshVehicleData();
  } catch (error) {
    showToast('Failed to delete vehicle', 'error');
  }
}

async function editVehicle(id) {
  const vehicle = vehicles.find(v => v.id === id);
  if (!vehicle) return;

  // Create inline edit form
  const row = document.querySelector(`tr[data-id="${id}"]`);
  if (!row) return;

  const cells = row.querySelectorAll('td');
  // Store original content in data attribute
  row.dataset.originalContent = JSON.stringify(Array.from(cells).map(cell => cell.innerHTML));

  // Replace with edit inputs (skip index and image columns)
  cells[2].innerHTML = `<input type="text" value="${vehicle.name}" class="form-input" style="width: 100%;">`;
  cells[3].innerHTML = `<input type="text" value="${vehicle.plate}" class="form-input" style="width: 100%;">`;
  cells[4].innerHTML = `
    <select class="form-select" style="width: 100%;">
      <option value="Car" ${vehicle.type === 'Car' ? 'selected' : ''}>Car</option>
      <option value="Truck" ${vehicle.type === 'Truck' ? 'selected' : ''}>Truck</option>
      <option value="Bus" ${vehicle.type === 'Bus' ? 'selected' : ''}>Bus</option>
    </select>
  `;
  cells[5].innerHTML = `
    <select class="form-select" style="width: 100%;">
      <option value="Active" ${vehicle.status === 'Active' ? 'selected' : ''}>Active</option>
      <option value="In Repair" ${vehicle.status === 'In Repair' ? 'selected' : ''}>In Repair</option>
    </select>
  `;

  // Replace action buttons
  cells[6].innerHTML = `
    <div class="action-buttons">
      <button class="btn btn-success btn-sm" onclick="saveVehicleEdit(${id})">
        <i class="fas fa-check"></i> Save
      </button>
      <button class="btn btn-secondary btn-sm" onclick="cancelVehicleEdit(${id})">
        <i class="fas fa-times"></i> Cancel
      </button>
    </div>
  `;
}

async function saveVehicleEdit(id) {
  const row = document.querySelector(`tr[data-id="${id}"]`);
  if (!row) return;

  const nameInput = row.querySelector('td:nth-child(3) input');
  const plateInput = row.querySelector('td:nth-child(4) input');
  const typeSelect = row.querySelector('td:nth-child(5) select');
  const statusSelect = row.querySelector('td:nth-child(6) select');

  if (!nameInput || !plateInput || !typeSelect || !statusSelect) {
    showToast('Edit form is corrupted. Please refresh the page.', 'error');
    return;
  }

  const formData = {
    name: nameInput.value.trim(),
    plate: plateInput.value.trim(),
    type: typeSelect.value,
    status: statusSelect.value
  };

  const errors = validateForm(formData, {
    name: { required: true, minLength: 2 },
    plate: { required: true, minLength: 3, pattern: /^[A-Z0-9\-]+$/, message: 'Plate number should contain only letters, numbers, and hyphens' }
  });

  if (errors.length > 0) {
    showToast(errors.join('<br>'), 'error', 'Validation Error');
    return;
  }

  try {
    const vehicle = vehicles.find(v => v.id === id);
    await apiRequest(`/api/vehicles/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ ...formData, image: vehicle.image })
    });
    showToast('Vehicle updated successfully', 'success');
    await refreshVehicleData();
  } catch (error) {
    showToast('Failed to update vehicle', 'error');
  }
}

function cancelVehicleEdit(id) {
  const row = document.querySelector(`tr[data-id="${id}"]`);
  if (!row || !row.dataset.originalContent) return;

  try {
    const originalContent = JSON.parse(row.dataset.originalContent);
    const cells = row.querySelectorAll('td');

    // Restore original content for each cell
    cells.forEach((cell, index) => {
      if (originalContent[index]) {
        cell.innerHTML = originalContent[index];
      }
    });

    // Clean up the stored data
    delete row.dataset.originalContent;
  } catch (error) {
    console.error('Error restoring original content:', error);
    // Fallback: just refresh the vehicle list
    renderVehicles();
  }
}

async function refreshVehicleData() {
  await loadVehicles();
  await populateDropdowns();
  updateDashboard();
  renderCharts();
}

async function loadVehicles() {
  try {
    vehicles = await apiRequest('/api/vehicles');
    renderVehicles();
  } catch (error) {
    showToast('Failed to load vehicles', 'error');
  }
}

function renderVehicles() {
  if (!vehicleList) return;
  vehicleList.innerHTML = "";

  // Get search/filter inputs
  const search = document.getElementById("searchVehicle")?.value.toLowerCase() || "";
  const filterType = document.getElementById("filterType")?.value || "";
  const filterStatus = document.getElementById("filterStatus")?.value || "";

  // Filter vehicles
  const filteredVehicles = vehicles.filter(v =>
    (v.name.toLowerCase().includes(search) || v.plate.toLowerCase().includes(search)) &&
    (filterType === "" || v.type === filterType) &&
    (filterStatus === "" || v.status === filterStatus)
  );

  // Create table rows
  filteredVehicles.forEach((v, index) => {
    const row = document.createElement("tr");
    row.setAttribute('data-id', v.id);
    row.innerHTML = `
      <td>${index + 1}</td>
      <td><img src="${v.image || '/placeholder.jpg'}" alt="${v.name}" loading="lazy"></td>
      <td>${v.name}</td>
      <td>${v.plate}</td>
      <td><span class="badge badge-${v.type.toLowerCase()}">${v.type}</span></td>
      <td><span class="badge badge-${v.status.toLowerCase().replace(' ', '-')}">${v.status}</span></td>
      <td>
        <div class="action-buttons">
          <button class="btn btn-primary btn-icon" onclick="editVehicle(${v.id})" title="Edit">
            <i class="fas fa-edit"></i>
          </button>
          <button class="btn btn-danger btn-icon" onclick="deleteVehicle(${v.id})" title="Delete">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      </td>
    `;
    vehicleList.appendChild(row);
  });

  // Show message if no vehicles
  if (filteredVehicles.length === 0) {
    const emptyRow = document.createElement("tr");
    emptyRow.innerHTML = `
      <td colspan="7" style="text-align: center; padding: 2rem; color: #64748b;">
        <i class="fas fa-car" style="font-size: 2rem; margin-bottom: 1rem; display: block;"></i>
        No vehicles found matching your criteria.
      </td>
    `;
    vehicleList.appendChild(emptyRow);
  }
}

// Unified dropdown population for all vehicle-related selects
async function populateDropdowns() {
  try {
    const res = await fetch('/api/vehicles');
    const vehicles = await res.json();

    // For Driver page
    const assignedVehicleSelect = document.getElementById("assignedVehicle");
    if (assignedVehicleSelect) {
      assignedVehicleSelect.innerHTML = '<option value="">Select Vehicle</option>';
      vehicles.forEach(v => {
        const option = document.createElement("option");
        option.value = v.plate;
        option.textContent = `${v.name} (${v.plate})`;
        assignedVehicleSelect.appendChild(option);
      });
    }

    // For Insurance page
    const insuredVehicleSelect = document.getElementById("insuredVehicle");
    if (insuredVehicleSelect) {
      insuredVehicleSelect.innerHTML = '<option value="">Select Vehicle</option>';
      vehicles.forEach(v => {
        const option = document.createElement("option");
        option.value = v.plate;
        option.textContent = `${v.name} (${v.plate})`;
        insuredVehicleSelect.appendChild(option);
      });
    }

    // For Maintenance page
    const maintenanceVehicleSelect = document.getElementById("maintenanceVehicle");
    if (maintenanceVehicleSelect) {
      maintenanceVehicleSelect.innerHTML = '<option value="">Select Vehicle</option>';
      vehicles.forEach(v => {
        const option = document.createElement("option");
        option.value = v.plate;
        option.textContent = `${v.name} (${v.plate})`;
        maintenanceVehicleSelect.appendChild(option);
      });
    }

    // For Fuel page
    const fuelVehicleSelect = document.getElementById("fuelVehicle");
    if (fuelVehicleSelect) {
      fuelVehicleSelect.innerHTML = '<option value="">Select Vehicle</option>';
      vehicles.forEach(v => {
        const option = document.createElement("option");
        option.value = v.plate;
        option.textContent = `${v.name} (${v.plate})`;
        fuelVehicleSelect.appendChild(option);
      });
    }
  } catch (err) {
    console.error("Error loading vehicles:", err);
  }
}

document.addEventListener("DOMContentLoaded", populateDropdowns);

if (vehicleForm) {
  vehicleForm.addEventListener("submit", async e => {
    e.preventDefault();

    const formData = new FormData();
    const name = document.getElementById("vehicleName").value.trim();
    const plate = document.getElementById("plateNumber").value.trim();
    const type = document.getElementById("vehicleType")?.value || "Car";
    const status = document.getElementById("vehicleStatus")?.value || "Active";
    const imgFile = document.getElementById("vehicleImage").files[0];

    // Validate form
    const validationData = { name, plate };
    const errors = validateForm(validationData, {
      name: { required: true, minLength: 2 },
      plate: { required: true, minLength: 3, pattern: /^[A-Z0-9\-]+$/, message: 'Plate number should contain only letters, numbers, and hyphens' }
    });

    if (errors.length > 0) {
      showToast(errors.join('<br>'), 'error', 'Validation Error');
      return;
    }

    formData.append('name', name);
    formData.append('plate', plate);
    formData.append('type', type);
    formData.append('status', status);
    if (imgFile) {
      formData.append('image', imgFile);
    }

    try {
      await apiRequest('/api/vehicles', {
        method: 'POST',
        headers: {}, // Let browser set content-type for FormData
        body: formData
      });
      showToast('Vehicle added successfully', 'success');
      vehicleForm.reset();
      await refreshVehicleData();
    } catch (error) {
      showToast('Failed to add vehicle', 'error');
    }
  });
}

// Enable search and filter
document.getElementById("searchVehicle")?.addEventListener("input", renderVehicles);
document.getElementById("filterType")?.addEventListener("change", renderVehicles);
document.getElementById("filterStatus")?.addEventListener("change", renderVehicles);

// Initial load
loadVehicles();


// ================= DRIVERS =================
const driverForm = document.getElementById("driverForm");
const driverList = document.getElementById("driverList");

let drivers = [];

async function loadDrivers() {
  try {
    const response = await fetch('/api/drivers');
    drivers = await response.json();
    renderDrivers();
  } catch (error) {
    console.error('Error loading drivers:', error);
  }
}

function renderDrivers() {
  if (!driverList) return;
  driverList.innerHTML = "";

  drivers.forEach((d) => {
    const vehicleObj = vehicles.find(v => v.plate === d.vehicle);
    const vehicleDisplay = vehicleObj ? `${vehicleObj.name} (${vehicleObj.type})` : (d.vehicle || "Unassigned");
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${d.name}</td>
      <td>${d.license}</td>
      <td>${vehicleDisplay}</td>
      <td>
        <div class="action-buttons">
          <button class="btn btn-primary btn-icon" onclick="editDriver(${d.id})" title="Edit">
            <i class="fas fa-edit"></i>
          </button>
          <button class="btn btn-danger btn-icon" onclick="deleteDriver(${d.id})" title="Delete">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      </td>
    `;
    driverList.appendChild(row);
  });

  // Show message if no drivers
  if (drivers.length === 0) {
    const emptyRow = document.createElement("tr");
    emptyRow.innerHTML = `
      <td colspan="4" style="text-align: center; padding: 2rem; color: #64748b;">
        <i class="fas fa-user-tie" style="font-size: 2rem; margin-bottom: 1rem; display: block;"></i>
        No drivers found.
      </td>
    `;
    driverList.appendChild(emptyRow);
  }
}

if (driverForm) {
  driverForm.addEventListener("submit", async e => {
    e.preventDefault();

    const name = document.getElementById("driverName").value.trim();
    const license = document.getElementById("licenseNumber").value.trim();
    const vehicle = document.getElementById("assignedVehicle").value;

    // Validate form
    const validationData = { name, license };
    const errors = validateForm(validationData, {
      name: { required: true, minLength: 2 },
      license: { required: true, minLength: 5 }
    });

    if (errors.length > 0) {
      showToast(errors.join('<br>'), 'error', 'Validation Error');
      return;
    }

    try {
      await apiRequest('/api/drivers', {
        method: 'POST',
        body: JSON.stringify({ name, license, vehicle: vehicle || null })
      });
      showToast('Driver added successfully', 'success');
      driverForm.reset();
      await loadDrivers();
      updateDashboard();
    } catch (error) {
      showToast('Failed to add driver', 'error');
    }
  });
}

async function deleteDriver(id) {
  if (!confirm('Are you sure you want to delete this driver?')) return;

  try {
    await apiRequest(`/api/drivers/${id}`, { method: 'DELETE' });
    showToast('Driver deleted successfully', 'success');
    await loadDrivers();
    updateDashboard();
  } catch (error) {
    showToast('Failed to delete driver', 'error');
  }
}

async function editDriver(id) {
  const driver = drivers.find(d => d.id === id);
  if (!driver) return;

  const newName = prompt("Enter new driver name:", driver.name);
  const newLicense = prompt("Enter new license number:", driver.license);
  const newVehicle = prompt("Enter assigned vehicle:", driver.vehicle);

  if (newName && newLicense) {
    try {
      const response = await fetch(`/api/drivers/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newName,
          license: newLicense,
          vehicle: newVehicle || driver.vehicle
        })
      });
      if (response.ok) {
        await loadDrivers();
        updateDashboard();
      }
    } catch (error) {
      console.error('Error editing driver:', error);
    }
  }
}

loadDrivers();


// ================= INSURANCE =================
const insuranceForm = document.getElementById("insuranceForm");
const insuranceList = document.getElementById("insuranceList");

let insurances = [];

async function loadInsurances() {
  try {
    const response = await fetch('/api/insurance');
    insurances = await response.json();
    renderInsurance();
  } catch (error) {
    console.error('Error loading insurances:', error);
  }
}

function renderInsurance() {
  if (!insuranceList) return;
  insuranceList.innerHTML = "";

  // Sort by expiry date (soonest first)
  const sortedInsurances = insurances.sort((a, b) => {
    if (!a.expiry) return 1;
    if (!b.expiry) return -1;
    return new Date(a.expiry) - new Date(b.expiry);
  });

  sortedInsurances.forEach((ins) => {
    const vehicleObj = vehicles.find(v => v.plate === ins.vehicle);
    const vehicleDisplay = vehicleObj
      ? `${vehicleObj.name} (${vehicleObj.type})`
      : (ins.vehicle || "-");

    let expiryDisplay = "-";
    let statusBadge = '<span class="badge badge-inactive">Unknown</span>';
    if (ins.expiry) {
      const expiryDate = new Date(ins.expiry);
      if (!isNaN(expiryDate)) {
        expiryDisplay = expiryDate.toLocaleDateString();

        const today = new Date();
        const daysUntilExpiry = Math.ceil((expiryDate - today) / (1000 * 60 * 60 * 24));

        if (daysUntilExpiry < 0) {
          statusBadge = '<span class="badge badge-expired">Expired</span>';
        } else if (daysUntilExpiry <= 30) {
          statusBadge = '<span class="badge badge-warning">Expiring Soon</span>';
        } else {
          statusBadge = '<span class="badge badge-active">Active</span>';
        }
      }
    }

    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${ins.policy}</td>
      <td>${vehicleDisplay}</td>
      <td>${expiryDisplay}</td>
      <td>${statusBadge}</td>
      <td>
        <div class="action-buttons">
          <button class="btn btn-primary btn-icon" onclick="editInsurance(${ins.id})" title="Edit">
            <i class="fas fa-edit"></i>
          </button>
          <button class="btn btn-danger btn-icon" onclick="deleteInsurance(${ins.id})" title="Delete">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      </td>
    `;
    insuranceList.appendChild(row);
  });

  // Show message if no insurance
  if (sortedInsurances.length === 0) {
    const emptyRow = document.createElement("tr");
    emptyRow.innerHTML = `
      <td colspan="5" style="text-align: center; padding: 2rem; color: #64748b;">
        <i class="fas fa-shield-alt" style="font-size: 2rem; margin-bottom: 1rem; display: block;"></i>
        No insurance records found.
      </td>
    `;
    insuranceList.appendChild(emptyRow);
  }
}

if (insuranceForm) {
  insuranceForm.addEventListener("submit", async e => {
    e.preventDefault();

    const policy = document.getElementById("policyNumber").value.trim();
    const vehicle = document.getElementById("insuredVehicle").value;
    const expiryRaw = document.getElementById("expiryDate").value;

    // Validate form
    const validationData = { policy, vehicle, expiry: expiryRaw };
    const errors = validateForm(validationData, {
      policy: { required: true, minLength: 3 },
      vehicle: { required: true },
      expiry: { required: true }
    });

    if (errors.length > 0) {
      showToast(errors.join('<br>'), 'error', 'Validation Error');
      return;
    }

    let expiry = "";
    if (expiryRaw) {
      const d = new Date(expiryRaw);
      if (!isNaN(d)) {
        expiry = d.toISOString();
      }
    }

    try {
      await apiRequest('/api/insurance', {
        method: 'POST',
        body: JSON.stringify({ policy, vehicle, expiry })
      });
      showToast('Insurance record added successfully', 'success');
      insuranceForm.reset();
      await loadInsurances();
      updateDashboard();
    } catch (error) {
      showToast('Failed to add insurance record', 'error');
    }
  });
}

async function deleteInsurance(id) {
  if (!confirm('Are you sure you want to delete this insurance record?')) return;

  try {
    await apiRequest(`/api/insurance/${id}`, { method: 'DELETE' });
    showToast('Insurance record deleted successfully', 'success');
    await loadInsurances();
    updateDashboard();
  } catch (error) {
    showToast('Failed to delete insurance record', 'error');
  }
}

async function editInsurance(id) {
  const insurance = insurances.find(ins => ins.id === id);
  if (!insurance) return;

  const newPolicy = prompt("Enter new policy number:", insurance.policy);
  const newVehicle = prompt("Enter insured vehicle plate:", insurance.vehicle);
  let newExpiry = prompt("Enter new expiry date (YYYY-MM-DD):", insurance.expiry);
  if (newPolicy && newVehicle && newExpiry) {
    const d = new Date(newExpiry);
    if (!isNaN(d)) {
      newExpiry = d.toISOString();
    }
    try {
      const response = await fetch(`/api/insurance/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          policy: newPolicy,
          vehicle: newVehicle,
          expiry: newExpiry
        })
      });
      if (response.ok) {
        await loadInsurances();
        updateDashboard();
      }
    } catch (error) {
      console.error('Error editing insurance:', error);
    }
  }
}

loadInsurances();


// ================= MAINTENANCE =================
const maintenanceForm = document.getElementById("maintenanceForm");
const maintenanceList = document.getElementById("maintenanceList");

let maintenanceRecords = [];

async function loadMaintenance() {
  try {
    const response = await fetch('/api/maintenance');
    maintenanceRecords = await response.json();
    renderMaintenance();
  } catch (error) {
    console.error('Error loading maintenance:', error);
  }
}

function renderMaintenance() {
  if (!maintenanceList) return;
  maintenanceList.innerHTML = "";

  // Sort by date (newest first)
  const sortedRecords = maintenanceRecords.sort((a, b) => new Date(b.date) - new Date(a.date));

  sortedRecords.forEach((m) => {
    const vehicleObj = vehicles.find(v => v.plate === m.vehicle);
    const vehicleDisplay = vehicleObj ? `${vehicleObj.name} (${vehicleObj.plate})` : m.vehicle;

    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${vehicleDisplay}</td>
      <td>${m.type}</td>
      <td>${new Date(m.date).toLocaleDateString()}</td>
      <td>$${parseFloat(m.cost || 0).toFixed(2)}</td>
      <td>
        <div class="action-buttons">
          <button class="btn btn-primary btn-icon" onclick="editMaintenance(${m.id})" title="Edit">
            <i class="fas fa-edit"></i>
          </button>
          <button class="btn btn-danger btn-icon" onclick="deleteMaintenance(${m.id})" title="Delete">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      </td>
    `;
    maintenanceList.appendChild(row);
  });

  // Show message if no maintenance records
  if (sortedRecords.length === 0) {
    const emptyRow = document.createElement("tr");
    emptyRow.innerHTML = `
      <td colspan="5" style="text-align: center; padding: 2rem; color: #64748b;">
        <i class="fas fa-tools" style="font-size: 2rem; margin-bottom: 1rem; display: block;"></i>
        No maintenance records found.
      </td>
    `;
    maintenanceList.appendChild(emptyRow);
  }

  populateMaintenanceDropdown();
}

if (maintenanceForm) {
  maintenanceForm.addEventListener("submit", async e => {
    e.preventDefault();

    const vehicle = document.getElementById("maintenanceVehicle").value;
    const type = document.getElementById("maintenanceType").value.trim();
    const date = document.getElementById("maintenanceDate").value;
    const cost = document.getElementById("maintenanceCost").value;

    // Validate form
    const validationData = { vehicle, type, date };
    const errors = validateForm(validationData, {
      vehicle: { required: true },
      type: { required: true, minLength: 3 },
      date: { required: true }
    });

    if (errors.length > 0) {
      showToast(errors.join('<br>'), 'error', 'Validation Error');
      return;
    }

    try {
      await apiRequest('/api/maintenance', {
        method: 'POST',
        body: JSON.stringify({
          vehicle,
          type,
          date,
          cost: cost ? parseFloat(cost) : 0
        })
      });
      showToast('Maintenance record added successfully', 'success');
      maintenanceForm.reset();
      await loadMaintenance();
      updateDashboard();
    } catch (error) {
      showToast('Failed to add maintenance record', 'error');
    }
  });
}

async function deleteMaintenance(id) {
  if (!confirm('Are you sure you want to delete this maintenance record?')) return;

  try {
    await apiRequest(`/api/maintenance/${id}`, { method: 'DELETE' });
    showToast('Maintenance record deleted successfully', 'success');
    await loadMaintenance();
    updateDashboard();
  } catch (error) {
    showToast('Failed to delete maintenance record', 'error');
  }
}

async function editMaintenance(id) {
  const maintenance = maintenanceRecords.find(m => m.id === id);
  if (!maintenance) return;

  const newVehicle = prompt("Enter vehicle plate:", maintenance.vehicle);
  const newType = prompt("Enter maintenance type:", maintenance.type);
  const newDate = prompt("Enter maintenance date (YYYY-MM-DD):", maintenance.date);
  const newCost = prompt("Enter maintenance cost:", maintenance.cost);

  if (newVehicle && newType && newDate && newCost) {
    try {
      const response = await fetch(`/api/maintenance/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vehicle: newVehicle,
          type: newType,
          date: newDate,
          cost: newCost
        })
      });
      if (response.ok) {
        await loadMaintenance();
      }
    } catch (error) {
      console.error('Error editing maintenance:', error);
    }
  }
}

loadMaintenance();


// ================= FUEL LOGS =================
const fuelForm = document.getElementById("fuelForm");
const fuelList = document.getElementById("fuelList");

let fuelLogs = [];

async function loadFuelLogs() {
  try {
    fuelLogs = await apiRequest('/api/fuel');
    renderFuelLogs();
  } catch (error) {
    showToast('Failed to load fuel logs', 'error');
  }
}

function renderFuelLogs() {
  if (!fuelList) return;
  fuelList.innerHTML = "";

  // Sort fuel logs by date (newest first)
  const sortedLogs = fuelLogs.sort((a, b) => new Date(b.date) - new Date(a.date));

  sortedLogs.forEach((log) => {
    const vehicleObj = vehicles.find(v => v.plate === log.vehicle);
    const vehicleDisplay = vehicleObj ? `${vehicleObj.name} (${vehicleObj.plate})` : log.vehicle;

    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${vehicleDisplay}</td>
      <td>${new Date(log.date).toLocaleDateString()}</td>
      <td>${parseFloat(log.amount).toFixed(2)} L</td>
      <td>$${parseFloat(log.cost).toFixed(2)}</td>
      <td>
        <div class="action-buttons">
          <button class="btn btn-danger btn-icon" onclick="deleteFuelLog(${log.id})" title="Delete">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      </td>
    `;
    fuelList.appendChild(row);
  });

  // Show message if no fuel logs
  if (sortedLogs.length === 0) {
    const emptyRow = document.createElement("tr");
    emptyRow.innerHTML = `
      <td colspan="5" style="text-align: center; padding: 2rem; color: #64748b;">
        <i class="fas fa-gas-pump" style="font-size: 2rem; margin-bottom: 1rem; display: block;"></i>
        No fuel logs found.
      </td>
    `;
    fuelList.appendChild(emptyRow);
  }
}

if (fuelForm) {
  fuelForm.addEventListener("submit", async e => {
    e.preventDefault();

    const vehicle = document.getElementById("fuelVehicle").value;
    const date = document.getElementById("fuelDate").value;
    const amount = document.getElementById("fuelAmount").value;
    const cost = document.getElementById("fuelCost").value;

    // Validate form
    const validationData = { vehicle, date, amount, cost };
    const errors = validateForm(validationData, {
      vehicle: { required: true },
      date: { required: true },
      amount: { required: true, pattern: /^\d+(\.\d{1,2})?$/, message: 'Amount should be a valid number' },
      cost: { required: true, pattern: /^\d+(\.\d{1,2})?$/, message: 'Cost should be a valid number' }
    });

    if (errors.length > 0) {
      showToast(errors.join('<br>'), 'error', 'Validation Error');
      return;
    }

    try {
      await apiRequest('/api/fuel', {
        method: 'POST',
        body: JSON.stringify({ vehicle, date, amount: parseFloat(amount), cost: parseFloat(cost) })
      });
      showToast('Fuel log added successfully', 'success');
      fuelForm.reset();
      await loadFuelLogs();
      renderCharts();
    } catch (error) {
      showToast('Failed to add fuel log', 'error');
    }
  });
}

async function deleteFuelLog(id) {
  if (!confirm('Are you sure you want to delete this fuel log?')) return;

  try {
    await apiRequest(`/api/fuel/${id}`, { method: 'DELETE' });
    showToast('Fuel log deleted successfully', 'success');
    await loadFuelLogs();
    renderCharts();
  } catch (error) {
    showToast('Failed to delete fuel log', 'error');
  }
}

loadFuelLogs();


// ================= DASHBOARD =================
function animateValue(id, start, end, duration, isCurrency = false) {
  const obj = document.getElementById(id);
  if (!obj) return;
  let startTime = null;

  function step(timestamp) {
    if (!startTime) startTime = timestamp;
    const progress = Math.min((timestamp - startTime) / duration, 1);
    const currentValue = Math.floor(progress * (end - start) + start);
    obj.textContent = isCurrency ? `$${currentValue.toLocaleString()}` : currentValue;
    if (progress < 1) requestAnimationFrame(step);
  }

  requestAnimationFrame(step);
}

async function updateDashboard() {
  const totalVehicles = document.getElementById("totalVehicles");
  const totalDrivers = document.getElementById("totalDrivers");
  const expiringInsurance = document.getElementById("expiringInsurance");
  const totalMaintenanceCost = document.getElementById("totalMaintenanceCost");
  const loadingMessage = document.getElementById("loadingMessage");
  const insuranceCard = document.querySelector(".stat-card.insurance");

  // Show loading message
  if (loadingMessage) loadingMessage.style.display = "block";

  try {
    // Load all data
    await Promise.all([
      loadVehicles(),
      loadDrivers(),
      loadInsurances(),
      loadMaintenance(),
      loadFuelLogs()
    ]);

    // Calculate expiring insurance
    const today = new Date();
    const next30 = new Date();
    next30.setDate(today.getDate() + 30);

    const expiring = insurances.filter(ins => {
      if (!ins.expiry) return false;
      const expiryDate = new Date(ins.expiry);
      if (isNaN(expiryDate)) return false;

      const exp = new Date(expiryDate.getFullYear(), expiryDate.getMonth(), expiryDate.getDate());
      const now = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const limit = new Date(next30.getFullYear(), next30.getMonth(), next30.getDate());

      return exp >= now && exp <= limit;
    });

    // Calculate total maintenance cost
    const totalCost = maintenanceRecords.reduce((sum, m) => sum + parseFloat(m.cost || 0), 0);

    // Update visual feedback for insurance card
    if (insuranceCard) {
      if (expiring.length > 0) {
        insuranceCard.classList.add("expiring");
        insuranceCard.classList.remove("safe");
      } else {
        insuranceCard.classList.add("safe");
        insuranceCard.classList.remove("expiring");
      }
    }

    // Animate dashboard values
    animateValue("totalVehicles", 0, vehicles.length, 800);
    animateValue("totalDrivers", 0, drivers.length, 800);
    animateValue("expiringInsurance", 0, expiring.length, 800);
    animateValue("totalMaintenanceCost", 0, totalCost, 800, true);

    // Render charts
    renderCharts();

  } catch (error) {
    console.error('Error loading dashboard data:', error);
    showToast('Failed to load dashboard data', 'error');
  } finally {
    // Hide loading message
    if (loadingMessage) loadingMessage.style.display = "none";
  }
}

// Refresh button handler
document.getElementById('refreshBtn')?.addEventListener('click', async () => {
  const btn = document.getElementById('refreshBtn');
  const icon = btn.querySelector('i');
  icon.classList.add('fa-spin');
  btn.disabled = true;

  await updateDashboard();

  setTimeout(() => {
    icon.classList.remove('fa-spin');
    btn.disabled = false;
  }, 1000);
});


// ================= CHARTS (Dashboard only) =================
let vehicleStatusChartInstance = null;
let fuelChartInstance = null;
let maintenanceChartInstance = null;
let vehicleDistributionChartInstance = null;

function renderCharts() {
  // Vehicle Status Chart (Active vs Inactive)
  const vehicleStatusChart = document.getElementById("vehicleStatusChart");
  if (vehicleStatusChart) {
    if (vehicleStatusChartInstance) vehicleStatusChartInstance.destroy();

    const activeCount = vehicles.filter(v => v.status === 'Active').length;
    const inactiveCount = vehicles.filter(v => v.status === 'In Repair').length;

    vehicleStatusChartInstance = new Chart(vehicleStatusChart.getContext("2d"), {
      type: "doughnut",
      data: {
        labels: ['Active', 'In Repair'],
        datasets: [{
          data: [activeCount, inactiveCount],
          backgroundColor: ['#10b981', '#f59e0b'],
          borderWidth: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { padding: 20, usePointStyle: true }
          },
          tooltip: {
            callbacks: {
              label: (context) => `${context.label}: ${context.parsed}`
            }
          }
        }
      }
    });
  }

  // Fuel Trends Chart
  const fuelChart = document.getElementById("fuelChart");
  if (fuelChart) {
    if (fuelChartInstance) fuelChartInstance.destroy();

    const fuelDataMap = new Map();
    fuelLogs.forEach(log => {
      if (!log || !log.date) return;

      let parsedDate = new Date(log.date);
      if (isNaN(parsedDate)) {
        parsedDate = new Date(log.date + 'T00:00:00');
      }
      if (isNaN(parsedDate)) return;

      const key = `${parsedDate.getFullYear()}-${String(parsedDate.getMonth()+1).padStart(2,'0')}`;
      const label = parsedDate.toLocaleString('default', { month: 'short', year: 'numeric' });

      const entry = fuelDataMap.get(key) || { label, total: 0 };
      entry.total += parseFloat(log.cost) || 0;
      fuelDataMap.set(key, entry);
    });

    const sortedKeys = Array.from(fuelDataMap.keys()).sort();
    const fuelLabels = sortedKeys.map(k => fuelDataMap.get(k).label);
    const fuelValues = sortedKeys.map(k => Number(fuelDataMap.get(k).total.toFixed(2)));

    fuelChartInstance = new Chart(fuelChart.getContext("2d"), {
      type: "line",
      data: {
        labels: fuelLabels.length > 0 ? fuelLabels : ['No Data'],
        datasets: [{
          label: "Fuel Costs ($)",
          data: fuelLabels.length > 0 ? fuelValues : [0],
          borderColor: "#f5576c",
          backgroundColor: "rgba(245, 87, 108, 0.2)",
          fill: true,
          tension: 0.4,
          pointRadius: fuelLabels.length > 0 ? 4 : 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 1000, easing: 'easeOutQuart' },
        scales: {
          x: { display: true },
          y: { beginAtZero: true, ticks: { callback: value => `$${value}`} }
        },
        plugins: {
          legend: { display: true },
          tooltip: {
            callbacks: {
              label: (context) => `$${context.parsed.y.toFixed(2)}`
            }
          }
        }
      }
    });
  }

  // Maintenance Overview Chart
  const maintenanceChart = document.getElementById("maintenanceChart");
  if (maintenanceChart) {
    if (maintenanceChartInstance) maintenanceChartInstance.destroy();

    const maintenanceDataMap = new Map();
    maintenanceRecords.forEach(record => {
      if (!record || !record.date) return;

      let parsedDate = new Date(record.date);
      if (isNaN(parsedDate)) return;

      const key = `${parsedDate.getFullYear()}-${String(parsedDate.getMonth()+1).padStart(2,'0')}`;
      const label = parsedDate.toLocaleString('default', { month: 'short', year: 'numeric' });

      const entry = maintenanceDataMap.get(key) || { label, cost: 0, count: 0 };
      entry.cost += parseFloat(record.cost) || 0;
      entry.count += 1;
      maintenanceDataMap.set(key, entry);
    });

    const sortedKeys = Array.from(maintenanceDataMap.keys()).sort();
    const maintenanceLabels = sortedKeys.map(k => maintenanceDataMap.get(k).label);
    const maintenanceCosts = sortedKeys.map(k => Number(maintenanceDataMap.get(k).cost.toFixed(2)));

    maintenanceChartInstance = new Chart(maintenanceChart.getContext("2d"), {
      type: "bar",
      data: {
        labels: maintenanceLabels.length > 0 ? maintenanceLabels : ['No Data'],
        datasets: [{
          label: "Maintenance Costs ($)",
          data: maintenanceLabels.length > 0 ? maintenanceCosts : [0],
          backgroundColor: "#f59e0b",
          borderRadius: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 1000, easing: 'easeOutQuart' },
        scales: {
          y: { beginAtZero: true, ticks: { callback: value => `$${value}`} }
        },
        plugins: {
          legend: { display: true },
          tooltip: {
            callbacks: {
              label: (context) => `$${context.parsed.y.toFixed(2)}`
            }
          }
        }
      }
    });
  }

  // Vehicle Distribution Chart
  const vehiclesChart = document.getElementById("vehiclesChart");
  if (vehiclesChart) {
    if (vehicleDistributionChartInstance) vehicleDistributionChartInstance.destroy();

    const vehicleTypes = {};
    vehicles.forEach(v => {
      if (!vehicleTypes[v.type]) vehicleTypes[v.type] = 0;
      vehicleTypes[v.type]++;
    });

    const labels = Object.keys(vehicleTypes);
    const data = Object.values(vehicleTypes);

    vehicleDistributionChartInstance = new Chart(vehiclesChart.getContext("2d"), {
      type: "bar",
      data: {
        labels: labels.length > 0 ? labels : ['No Data'],
        datasets: [{
          label: "Number of Vehicles",
          data: labels.length > 0 ? data : [0],
          backgroundColor: ["#4facfe", "#43e97b", "#f093fb", "#a78bfa"],
          borderRadius: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 1000, easing: 'easeOutQuart' },
        scales: {
          y: { beginAtZero: true, ticks: { stepSize: 1 } }
        },
        plugins: {
          legend: { display: false }
        }
      }
    });
  }
}

// Remove standalone renderCharts(); and updateDashboard(); at the bottom (they are now handled via DOMContentLoaded)

document.addEventListener("DOMContentLoaded", () => {
  initThemeToggle();
  updateDashboard();
});