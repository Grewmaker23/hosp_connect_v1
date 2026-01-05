// src/Dashboard.js
import React, { useState, useEffect } from 'react';
import { auth, db } from './firebase';
import { doc, getDoc, updateDoc, collection, addDoc, query, where, getDocs, serverTimestamp, orderBy, limit } from "firebase/firestore";
import AIAssistant from './AIAssistant';

const indianStatesAndDistricts = { 
    "Kerala": ["Alappuzha", "Ernakulam", "Idukki", "Kannur", "Kasaragod", "Kollam", "Kottayam", "Kozhikode", "Malappuram", "Palakkad", "Pathanamthitta", "Thiruvananthapuram", "Thrissur", "Wayanad"],
    "Tamil Nadu": ["Chennai", "Coimbatore", "Madurai", "Salem", "Tiruchirappalli"],
    "Karnataka": ["Bengaluru", "Mysuru", "Mangaluru"],
    "Maharashtra": ["Mumbai", "Pune", "Nagpur"],
};

const Dashboard = ({ user }) => {
    // --- SHARED STATES ---
    const [userProfile, setUserProfile] = useState(null);
    const [loading, setLoading] = useState(true);

    // --- PATIENT STATES ---
    const [healthRecords, setHealthRecords] = useState([]);
    const [locationHistory, setLocationHistory] = useState([]);
    const [vaccinations, setVaccinations] = useState([]);
    const [patientTab, setPatientTab] = useState('profile'); 
    const [doctorList, setDoctorList] = useState([]);
    const [deptFilter, setDeptFilter] = useState('All');
    const [linkInput, setLinkInput] = useState(''); 
    const [myAppointments, setMyAppointments] = useState([]);
    const [bookingModalOpen, setBookingModalOpen] = useState(false);
    const [doctorToBook, setDoctorToBook] = useState(null);
    const [bookingDate, setBookingDate] = useState('');
    const [bookingTime, setBookingTime] = useState('');
    const [bookingReason, setBookingReason] = useState('');
    const [isEditing, setIsEditing] = useState(false);
    const [newFullName, setNewFullName] = useState('');
    const [dob, setDob] = useState('');
    const [gender, setGender] = useState('');
    const [bloodGroup, setBloodGroup] = useState('');
    const [allergies, setAllergies] = useState('');
    const [address, setAddress] = useState('');

    // --- DOCTOR STATES ---
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState([]);
    const [selectedPatient, setSelectedPatient] = useState(null);
    const [isViewingPatient, setIsViewingPatient] = useState(false);
    const [editingPatientData, setEditingPatientData] = useState(null);
    const [doctorActionTab, setDoctorActionTab] = useState('appointments'); 
    const [admittedPatients, setAdmittedPatients] = useState([]);
    const [clinicalData, setClinicalData] = useState({ medications: [], labs: [], diet: [], pathology: [] });
    const [active360Tab, setActive360Tab] = useState('meds');
    const [doctorAppointments, setDoctorAppointments] = useState([]);
    
    // NEW: PRESCRIPTION & INVENTORY STATES
    const [rxMedicines, setRxMedicines] = useState([]); 
    const [rxDrug, setRxDrug] = useState('');
    const [rxDose, setRxDose] = useState('');
    const [rxFreq, setRxFreq] = useState('');
    const [rxQty, setRxQty] = useState(''); 
    const [pharmacyList, setPharmacyList] = useState([]); 

    // DOCTOR FORMS
    const [vitals, setVitals] = useState('');
    const [observation, setObservation] = useState('');
    const [diagnosis, setDiagnosis] = useState('');
    const [prescription, setPrescription] = useState(''); // Keep for backward compatibility

    const [selectedState, setSelectedState] = useState('');
    const [selectedDistrict, setSelectedDistrict] = useState('');
    const [locationFormMessage, setLocationFormMessage] = useState('');
    const [vaccineName, setVaccineName] = useState('');
    const [dateAdministered, setDateAdministered] = useState('');
    const [vaccineBatch, setVaccineBatch] = useState('');
    const [vaccineFormMessage, setVaccineFormMessage] = useState('');
    const [selectedPatientRecords, setSelectedPatientRecords] = useState([]);
    const [selectedPatientVaccinations, setSelectedPatientVaccinations] = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);

    // --- INITIAL DATA FETCH ---
    useEffect(() => {
        const fetchUserData = async () => {
            if (!user) return;
            const userDoc = await getDoc(doc(db, "users", user.uid));
            if (userDoc.exists()) {
                const profileData = userDoc.data();
                setUserProfile(profileData);
                
                setNewFullName(profileData.fullName || ''); setDob(profileData.dob || ''); setGender(profileData.gender || '');
                setBloodGroup(profileData.bloodGroup || ''); setAllergies(profileData.allergies || ''); setAddress(profileData.address || '');

                if (profileData.role === 'patient') {
                    const healthRecordsQuery = query(collection(db, "healthRecords"), where("patientId", "==", user.uid), orderBy("createdAt", "desc"));
                    const locationQuery = query(collection(db, "locationHistory"), where("patientId", "==", user.uid), orderBy("date", "desc"));
                    const vaccinationQuery = query(collection(db, "vaccinations"), where("patientId", "==", user.uid), orderBy("dateAdministered", "desc"));
                    const apptQuery = query(collection(db, "appointments"), where("patientId", "==", user.uid), orderBy("date", "desc"));

                    const [hrSnap, locSnap, vaxSnap, apptSnap] = await Promise.all([ getDocs(healthRecordsQuery), getDocs(locationQuery), getDocs(vaccinationQuery), getDocs(apptQuery) ]);
                    
                    let combinedRecords = hrSnap.docs.map(doc => ({ id: doc.id, ...doc.data() }));

                    if (profileData.Patient_ID) {
                        const clinicalQ = query(collection(db, 'clinicalRecords'), where('Patient_ID', '==', profileData.Patient_ID));
                        const clinicalSnap = await getDocs(clinicalQ);
                        const csvRecords = clinicalSnap.docs.map(doc => ({
                             id: doc.id,
                             type: 'csv',
                             createdAt: doc.data().importedAt,
                             doctorName: 'Hospital System',
                             observation: `${doc.data().recordType?.toUpperCase()}: ${doc.data().Test_Name || doc.data().Drug_Name || doc.data().Diet_Type || 'Details'} - ${doc.data().Test_Value || doc.data().Dosage || ''}`,
                             diagnosis: 'Imported Record'
                        }));
                        combinedRecords = [...combinedRecords, ...csvRecords];
                    }
                    
                    setHealthRecords(combinedRecords);
                    setLocationHistory(locSnap.docs.map(doc => doc.data()));
                    setVaccinations(vaxSnap.docs.map(doc => doc.data()));
                    setMyAppointments(apptSnap.docs.map(doc => ({id: doc.id, ...doc.data()})));
                    const docDirSnap = await getDocs(collection(db, 'doctorDirectory'));
                    setDoctorList(docDirSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
                }

                if (profileData.role === 'doctor') {
                    try {
                        const q = query(collection(db, 'patientRecords'), orderBy('Admission_Date', 'desc'), limit(50));
                        const snapshot = await getDocs(q);
                        setAdmittedPatients(snapshot.docs.map(doc => ({ docId: doc.id, ...doc.data() })));
                    } catch (e) { console.error(e); }

                    if (profileData.doctorId) {
                        try {
                            const apptQ = query(collection(db, 'appointments'), where('doctorCsvId', '==', profileData.doctorId));
                            const apptSnap = await getDocs(apptQ);
                            setDoctorAppointments(apptSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
                        } catch(e) { console.error(e); }
                    }

                    // FETCH PHARMACY INVENTORY
                    try {
                        const invSnap = await getDocs(collection(db, 'pharmacyInventory'));
                        setPharmacyList(invSnap.docs.map(d => d.data().name));
                    } catch(e) { console.error(e); }
                }
            }
            setLoading(false);
        };
        fetchUserData();
    }, [user]);

    // --- DOCTOR FEATURES ---
    const getDoctorStats = () => {
        const total = doctorAppointments.length;
        const pending = doctorAppointments.filter(a => a.status === 'Scheduled').length;
        const completed = doctorAppointments.filter(a => a.status === 'Completed').length;
        return { total, pending, completed };
    };

    const updateApptStatus = async (apptId, newStatus) => {
        try {
            await updateDoc(doc(db, "appointments", apptId), { status: newStatus });
            setDoctorAppointments(prev => prev.map(a => a.id === apptId ? {...a, status: newStatus} : a));
        } catch(e) { alert("Error"); }
    };

    // PRESCRIPTION HANDLER (IMPROVED)
    const addMedicineRow = (e) => {
        e.preventDefault();
        if(!rxDrug || !rxDose) return alert("Please enter Drug Name and Dosage");
        setRxMedicines([...rxMedicines, { drug: rxDrug, dose: rxDose, freq: rxFreq, qty: rxQty }]);
        setRxDrug(''); setRxDose(''); setRxFreq(''); setRxQty('');
    };

    const removeMedicineRow = (index) => {
        const newList = [...rxMedicines];
        newList.splice(index, 1);
        setRxMedicines(newList);
    };

    const handleSavePrescription = async (e) => {
        e.preventDefault();
        if (!selectedPatient) return;
        if (rxMedicines.length === 0 && !diagnosis) return alert("Please add diagnosis and at least one medicine.");
        
        await addDoc(collection(db, "healthRecords"), { 
            doctorId: user.uid, 
            patientId: selectedPatient.id, 
            patientName: selectedPatient.fullName, 
            vitals, 
            prescription: rxMedicines.map(m => `${m.drug} (${m.dose})`).join(', '),
            medicines: rxMedicines,
            observation, 
            diagnosis, 
            doctorName: userProfile?.fullName, 
            createdAt: serverTimestamp(),
            type: 'Prescription',
            status: 'Pending'
        });
        
        setVitals(''); setObservation(''); setDiagnosis(''); setRxMedicines([]);
        alert(`Prescription Sent to Pharmacy!`);
        handleSelectPatient(selectedPatient, selectedPatient.id ? 'auth' : 'csv'); 
    };

    // STANDARD HANDLERS
    const handleProfileUpdate = async (e) => { e.preventDefault(); if (!newFullName.trim()) return; const userDocRef = doc(db, "users", user.uid); const updatedProfileData = { fullName: newFullName, dob, gender, bloodGroup, allergies, address }; await updateDoc(userDocRef, updatedProfileData); setUserProfile({ ...userProfile, ...updatedProfileData }); setIsEditing(false); };
    const openBookingModal = (doctor) => { setDoctorToBook(doctor); setBookingModalOpen(true); };
    const handleConfirmBooking = async (e) => { e.preventDefault(); if(!bookingDate || !bookingTime) return alert("Select date/time"); try { const newAppt = { patientId: user.uid, patientName: userProfile.fullName, patientPhone: userProfile.phoneNumber || 'N/A', doctorCsvId: doctorToBook.doctorId, doctorName: doctorToBook.name, doctorDept: doctorToBook.department, date: bookingDate, time: bookingTime, reason: bookingReason, status: 'Scheduled', createdAt: serverTimestamp() }; await addDoc(collection(db, "appointments"), newAppt); alert("Booked!"); setBookingModalOpen(false); setBookingDate(''); setBookingTime(''); setBookingReason(''); setMyAppointments(prev => [...prev, newAppt]); } catch(e) { alert("Failed to book."); } };
    const handleLinkPatient = async (e) => { e.preventDefault(); if (!linkInput) return; const q = query(collection(db, 'patientRecords'), where('Patient_ID', '==', linkInput)); const snapshot = await getDocs(q); if (snapshot.empty) { alert("Invalid ID."); return; } await updateDoc(doc(db, 'users', user.uid), { Patient_ID: linkInput, isLinked: true }); alert(`Linked to ${linkInput}. Refreshing...`); window.location.reload(); };
    const handleSelectPatient = async (patient, source = 'search') => { let normalizedPatient = patient; if (source === 'csv') { normalizedPatient = { ...patient, id: patient.docId, fullName: patient.Name, phoneNumber: patient.Patient_ID }; } setSelectedPatient(normalizedPatient); setSearchQuery(''); setSearchResults([]); setHistoryLoading(true); if (normalizedPatient.id) { const hrQuery = query(collection(db, 'healthRecords'), where('patientId', '==', normalizedPatient.id), orderBy('createdAt', 'desc')); const vaxQuery = query(collection(db, 'vaccinations'), where('patientId', '==', normalizedPatient.id), orderBy('dateAdministered', 'desc')); const [hrSnapshot, vaxSnapshot] = await Promise.all([getDocs(hrQuery), getDocs(vaxQuery)]); setSelectedPatientRecords(hrSnapshot.docs.map(doc => doc.data())); setSelectedPatientVaccinations(vaxSnapshot.docs.map(doc => doc.data())); } setHistoryLoading(false); setDoctorActionTab('clinicalView'); };
    
    // SEARCH LOGIC (IMPROVED)
    useEffect(() => {
        if (searchQuery.trim() === '') { setSearchResults([]); return; }
        
        const searchPatients = async () => {
            let q;
            // Check if input is a number (Phone Search)
            if (/^\d+$/.test(searchQuery)) {
                // NOTE: Firestore searching by phone string
                q = query(collection(db, 'users'), where('role', '==', 'patient'), where('phoneNumber', '>=', '+91' + searchQuery), where('phoneNumber', '<=', '+91' + searchQuery + '\uf8ff'));
            } else {
                // Name Search (Case sensitive)
                q = query(collection(db, 'users'), where('role', '==', 'patient'), where('fullName', '>=', searchQuery), where('fullName', '<=', searchQuery + '\uf8ff'));
            }
            
            try {
                const querySnapshot = await getDocs(q);
                setSearchResults(querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
            } catch (error) { console.error(error); }
        };
        const timeoutId = setTimeout(() => { searchPatients(); }, 500);
        return () => clearTimeout(timeoutId);
    }, [searchQuery]);

    // HANDLERS
    const handleAddRecord = async (e) => { e.preventDefault(); if (!selectedPatient) return; await addDoc(collection(db, "healthRecords"), { doctorId: user.uid, patientId: selectedPatient.id, patientName: selectedPatient.fullName, vitals, prescription, observation, diagnosis, doctorName: userProfile?.fullName, createdAt: serverTimestamp() }); setVitals(''); setPrescription(''); setObservation(''); setDiagnosis(''); alert(`Record added.`); };
    const handleLocationUpdate = async (e) => { e.preventDefault(); if (!selectedPatient) return; await addDoc(collection(db, "locationHistory"), { patientId: selectedPatient.id, patientName: selectedPatient.fullName, doctorId: user.uid, doctorName: userProfile?.fullName, state: selectedState, district: selectedDistrict, date: new Date().toISOString() }); setLocationFormMessage(`Updated!`); setSelectedState(''); setSelectedDistrict(''); };
    const handleAddVaccination = async (e) => { e.preventDefault(); if (!selectedPatient) return; await addDoc(collection(db, "vaccinations"), { patientId: selectedPatient.id, patientName: selectedPatient.fullName, doctorId: user.uid, doctorName: userProfile?.fullName, vaccineName, dateAdministered, batchNumber: vaccineBatch, createdAt: serverTimestamp() }); setVaccineFormMessage(`Added!`); setVaccineName(''); setDateAdministered(''); setVaccineBatch(''); };
    const handleDoctorUpdatePatientProfile = async (e) => { e.preventDefault(); if (!editingPatientData) return; const patientDocRef = doc(db, "users", selectedPatient.id); await updateDoc(patientDocRef, editingPatientData); alert("Updated!"); setIsViewingPatient(false); setEditingPatientData(null); setSelectedPatient(null); setSearchQuery(''); };
    const openPatientEditor = () => { setEditingPatientData({ ...selectedPatient }); setIsViewingPatient(true); };
    const handlePatientEditorChange = (e) => { const { name, value } = e.target; setEditingPatientData(prevData => ({ ...prevData, [name]: value })); };
    
    // HELPERS
    const renderProfileForm = () => ( <form onSubmit={handleProfileUpdate} className="form-card"><h2>Edit Profile</h2><label>Full Name</label><input type="text" value={newFullName} onChange={e => setNewFullName(e.target.value)} required /><label>Date of Birth</label><input type="date" value={dob} onChange={e => setDob(e.target.value)} required /><label>Gender</label><select value={gender} onChange={e => setGender(e.target.value)} required><option value="">Select Gender</option><option value="Male">Male</option><option value="Female">Female</option><option value="Other">Other</option></select><label>Blood Group</label><select value={bloodGroup} onChange={e => setBloodGroup(e.target.value)} required><option value="">Select</option><option value="A+">A+</option><option value="A-">A-</option><option value="B+">B+</option><option value="B-">B-</option><option value="AB+">AB+</option><option value="AB-">AB-</option><option value="O+">O+</option><option value="O-">O-</option></select><label>Known Allergies</label><input type="text" value={allergies} onChange={e => setAllergies(e.target.value)} /><label>Address</label><textarea value={address} onChange={e => setAddress(e.target.value)} rows="3"></textarea><div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}><button type="submit">Save Changes</button>{isEditing && <button type="button" onClick={() => setIsEditing(false)} style={{backgroundColor: '#555'}}>Cancel</button>}</div></form> );
    const renderPatientEditor = () => ( <div className="profile-editor-overlay"><div className="profile-editor-content"><form onSubmit={handleDoctorUpdatePatientProfile} className="form-card"><h2 style={{marginBottom: '20px'}}>Editing {selectedPatient.fullName}</h2><label>Full Name</label><input type="text" name="fullName" value={editingPatientData.fullName} onChange={handlePatientEditorChange} required /><label>Date of Birth</label><input type="date" name="dob" value={editingPatientData.dob} onChange={handlePatientEditorChange} required /><label>Gender</label><select name="gender" value={editingPatientData.gender} onChange={handlePatientEditorChange} required><option value="">Select</option><option value="Male">Male</option><option value="Female">Female</option><option value="Other">Other</option></select><label>Blood Group</label><select name="bloodGroup" value={editingPatientData.bloodGroup} onChange={handlePatientEditorChange} required><option value="">Select</option><option value="A+">A+</option><option value="A-">A-</option><option value="B+">B+</option><option value="B-">B-</option><option value="AB+">AB+</option><option value="AB-">AB-</option><option value="O+">O+</option><option value="O-">O-</option></select><label>Known Allergies</label><input type="text" name="allergies" value={editingPatientData.allergies} onChange={handlePatientEditorChange} /><label>Address</label><textarea name="address" value={editingPatientData.address} onChange={handlePatientEditorChange} rows="3"></textarea><div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}><button type="submit">Save Patient Profile</button><button type="button" onClick={() => setIsViewingPatient(false)} style={{backgroundColor: '#555'}}>Close</button></div></form></div></div> );
    const getCombinedTimeline = () => { const records = healthRecords.map(rec => ({ type: rec.type === 'csv' ? 'csv' : 'record', date: rec.createdAt?.toDate ? rec.createdAt.toDate() : (rec.createdAt || new Date()), data: rec })); const vax = vaccinations.map(v => ({ type: 'vaccination', date: new Date(v.dateAdministered), data: v })); return [...records, ...vax].sort((a, b) => b.date - a.date); };
    const getFilteredDoctors = () => { if (deptFilter === 'All') return doctorList; return doctorList.filter(d => d.department === deptFilter); };
    const uniqueDepartments = ['All', ...new Set(doctorList.map(d => d.department))];

    if (loading) return <div className="loading-spinner-overlay"><div className="loading-spinner"></div></div>;
    if (userProfile?.role === 'patient' && isEditing) return <div className="app-container">{renderProfileForm()}</div>;

    // --- MAIN RENDER ---
    return (
        <div className="app-container">
            {isViewingPatient && renderPatientEditor()}
            {bookingModalOpen && doctorToBook && (
                <div className="profile-editor-overlay">
                    <div className="profile-editor-content">
                        <form onSubmit={handleConfirmBooking} className="form-card">
                            <h2 style={{color: '#1193d4'}}>Book Appointment</h2>
                            <p><strong>Dr. {doctorToBook.name}</strong></p>
                            <input type="date" value={bookingDate} onChange={e => setBookingDate(e.target.value)} required />
                            <input type="time" value={bookingTime} onChange={e => setBookingTime(e.target.value)} required />
                            <textarea value={bookingReason} onChange={e => setBookingReason(e.target.value)} rows="2" placeholder="Reason"></textarea>
                            <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}><button type="submit">Confirm</button><button type="button" onClick={() => setBookingModalOpen(false)} style={{backgroundColor: '#555'}}>Cancel</button></div>
                        </form>
                    </div>
                </div>
            )}

            <header className="dashboard-header">
                <div><h2>Welcome, {userProfile?.fullName || userProfile?.email}</h2><p style={{color: '#a0aec0', fontStyle: 'italic', marginTop: '5px'}}>"Empowering Health, Connecting Lives."</p></div>
                <button onClick={() => auth.signOut()}>Sign Out</button>
            </header>

            <main>
                {/* --- PATIENT VIEW --- */}
                {userProfile?.role === 'patient' && ( 
                    <div>
                        {!userProfile.Patient_ID && (
                            <div className="form-card" style={{marginBottom: '20px', border: '2px solid #ecc94b'}}><h3 style={{color: '#ecc94b'}}>⚠️ Link Your Medical Record</h3><p>Enter ID (e.g. <strong>P0001</strong>)</p><form onSubmit={handleLinkPatient} style={{display: 'flex', gap: '10px', marginTop: '10px'}}><input type="text" placeholder="ID (e.g. P0001)" value={linkInput} onChange={e => setLinkInput(e.target.value)} style={{flex: 1}} /><button type="submit" style={{background: '#ecc94b', color: 'black'}}>Link</button></form></div>
                        )}
                        <div className="auth-tabs" style={{justifyContent: 'flex-start', marginBottom: '20px'}}>
                            <button onClick={() => setPatientTab('profile')} className={`auth-tab ${patientTab === 'profile' && 'active'}`}>My Profile</button>
                            <button onClick={() => setPatientTab('timeline')} className={`auth-tab ${patientTab === 'timeline' && 'active'}`}>History</button>
                            <button onClick={() => setPatientTab('doctors')} className={`auth-tab ${patientTab === 'doctors' && 'active'}`}>Find Doctors</button>
                            <button onClick={() => setPatientTab('my_appts')} className={`auth-tab ${patientTab === 'my_appts' && 'active'}`}>Appointments</button>
                        </div>
                        {patientTab === 'profile' && ( <div style={{display: 'grid', gridTemplateColumns: 'minmax(350px, 1fr) 2fr', gap: '2rem'}}><div className="info-card"><div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}><h3 className="section-title">Personal Details</h3><button onClick={() => setIsEditing(true)} style={{fontSize: '0.9rem', padding: '6px 12px'}}>Edit</button></div><p><strong>Name:</strong> {userProfile.fullName}</p><p><strong>DOB:</strong> {userProfile.dob}</p><p><strong>Gender:</strong> {userProfile.gender}</p><p><strong>Blood:</strong> {userProfile.bloodGroup}</p><p><strong>Address:</strong> {userProfile.address}</p>{userProfile.Patient_ID && <p style={{color: '#48bb78', marginTop: '10px'}}><strong>Linked ID:</strong> {userProfile.Patient_ID}</p>}</div><div className="info-card"><h3 className="section-title">Location History</h3><div className="records-list"><ul>{locationHistory.length > 0 ? (locationHistory.map((entry, index) => ( <li key={index}><strong>{`${entry.district}, ${entry.state}`}</strong><br/><small>{new Date(entry.date).toLocaleDateString()}</small></li> ))) : (<p>No location history.</p>)}</ul></div></div></div> )}
                        {patientTab === 'timeline' && ( <div className="info-card"><h3 className="section-title">My Medical Timeline</h3><div className="records-list"><ul style={{maxHeight: '60vh', overflowY: 'auto'}}>{getCombinedTimeline().length > 0 ? (getCombinedTimeline().map((item, index) => ( <li key={index}>{item.type === 'record' || item.type === 'csv' ? ( <> <p style={{fontWeight: 'bold'}}>Medical Record - {item.date.toLocaleDateString()}</p> <p><strong>Doctor:</strong> {item.data.doctorName || 'N/A'}</p> <p><strong>Observation:</strong> {item.data.observation || 'N/A'}</p> </> ) : ( <> <p style={{fontWeight: 'bold', color: '#1193d4'}}>Vaccination - {item.date.toLocaleDateString()}</p> <p><strong>Vaccine:</strong> {item.data.vaccineName}</p> </> )}</li> ))) : (<p>No events recorded.</p>)}</ul></div></div> )}
                        {patientTab === 'doctors' && ( <div className="info-card"><div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px'}}><h3 className="section-title">Doctor Directory</h3><select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} style={{padding: '8px', borderRadius: '5px', background: '#2d3748', color: 'white', border: '1px solid #4a5568'}}>{uniqueDepartments.map(dept => <option key={dept} value={dept}>{dept}</option>)}</select></div><div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px'}}>{getFilteredDoctors().map(doc => ( <div key={doc.id} style={{background: '#2d3748', padding: '15px', borderRadius: '8px', borderLeft: doc.availability === 'Available' ? '4px solid #48bb78' : '4px solid #e53e3e'}}><h4 style={{margin: '0 0 5px 0'}}>{doc.name}</h4><p style={{color: '#1193d4', fontWeight: 'bold', fontSize: '0.9rem', margin: 0}}>{doc.specialization}</p><p style={{fontSize: '0.8rem', color: '#a0aec0'}}>{doc.shift?.start} - {doc.shift?.end} • {doc.opdDays}</p><div style={{marginTop: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}><span style={{padding: '2px 8px', borderRadius: '4px', fontSize: '0.8rem', color: 'black', backgroundColor: doc.availability === 'Available' ? '#48bb78' : '#e53e3e'}}>{doc.availability}</span>{doc.availability === 'Available' && <button onClick={() => openBookingModal(doc)} style={{fontSize: '0.8rem', padding: '4px 8px', background: '#2b6cb0', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer'}}>Book</button>}</div></div> ))}</div></div> )}
                        {patientTab === 'my_appts' && ( <div className="info-card"><h3 className="section-title">My Appointments</h3><div className="records-list">{myAppointments.length > 0 ? ( <table style={{width: '100%', borderCollapse: 'collapse', color: '#e2e8f0'}}><thead><tr style={{borderBottom:'1px solid #4a5568', textAlign:'left'}}><th>Date</th><th>Time</th><th>Doctor</th><th>Status</th></tr></thead><tbody>{myAppointments.map(app => ( <tr key={app.id} style={{borderBottom:'1px solid #2d3748'}}><td style={{padding:'10px'}}>{app.date}</td><td>{app.time}</td><td>{app.doctorName}</td><td><span style={{background: app.status==='Completed'?'#48bb78':app.status==='Cancelled'?'#e53e3e':'#ecc94b', color:'black', padding:'2px 6px', borderRadius:'4px', fontSize:'0.8rem'}}>{app.status}</span></td></tr> ))}</tbody></table> ) : <p>No appointments.</p>}</div></div> )}
                    </div> 
                )}
                
                {/* --- DOCTOR VIEW --- */}
                {userProfile?.role === 'doctor' && (
                    <div style={{display: 'flex', flexDirection: 'column', gap: '20px'}}>
                        {/* STATS */}
                        <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px'}}>
                            <div style={{background: '#2d3748', padding: '20px', borderRadius: '8px', borderLeft: '5px solid #1193d4'}}><h4 style={{margin:0, color: '#a0aec0'}}>Total Appointments</h4><p style={{fontSize: '2rem', fontWeight: 'bold', margin: '10px 0'}}>{getDoctorStats().total}</p></div>
                            <div style={{background: '#2d3748', padding: '20px', borderRadius: '8px', borderLeft: '5px solid #ecc94b'}}><h4 style={{margin:0, color: '#a0aec0'}}>Pending</h4><p style={{fontSize: '2rem', fontWeight: 'bold', margin: '10px 0'}}>{getDoctorStats().pending}</p></div>
                            <div style={{background: '#2d3748', padding: '20px', borderRadius: '8px', borderLeft: '5px solid #48bb78'}}><h4 style={{margin:0, color: '#a0aec0'}}>Completed</h4><p style={{fontSize: '2rem', fontWeight: 'bold', margin: '10px 0'}}>{getDoctorStats().completed}</p></div>
                        </div>

                        <div style={{display: 'grid', gridTemplateColumns: 'minmax(350px, 1fr) 2fr', gap: '2rem'}}>
                            <div>
                                <div className="form-card"><h3 className="section-title">Search Patient</h3><input type="text" placeholder="Search by Name OR Phone..." value={searchQuery} onChange={e => { setSearchQuery(e.target.value); }} />{searchResults.length > 0 && ( <ul style={{ listStyle: 'none', padding: 0, margin: '10px 0 0 0', border: '1px solid #555', borderRadius: '8px' }}> {searchResults.map(patient => ( <li key={patient.id} onClick={() => handleSelectPatient(patient, 'search')} style={{ padding: '10px', cursor: 'pointer', borderBottom: '1px solid #444' }}> {patient.fullName} ({patient.phoneNumber}) </li> ))} </ul> )}</div>
                                <div className="info-card" style={{marginTop: '20px'}}><h3 className="section-title">Admitted Patients</h3><div className="records-list" style={{maxHeight: '400px', overflowY: 'auto'}}>{admittedPatients.length > 0 ? ( <table style={{width: '100%', fontSize: '0.9rem', color: '#e2e8f0', borderCollapse: 'collapse'}}><thead><tr style={{textAlign: 'left'}}><th>ID</th><th>Name</th><th>Dept</th></tr></thead><tbody>{admittedPatients.map((p, i) => ( <tr key={i} onClick={() => handleSelectPatient(p, 'csv')} style={{cursor: 'pointer', borderBottom: '1px solid #2d3748'}}><td style={{padding: '8px', color: '#63b3ed'}}>{p.Patient_ID}</td><td style={{padding: '8px'}}>{p.Name}</td><td style={{padding: '8px'}}>{p.Department}</td></tr> ))}</tbody></table> ) : <p>No admitted patients found.</p>}</div></div>
                            </div>
                            <div>
                                {!selectedPatient ? ( 
                                    <div className="info-card"><h3 className="section-title">Manage Appointments</h3>{doctorAppointments.length > 0 ? ( <div className="table-responsive"><table style={{width: '100%', borderCollapse: 'collapse', color: '#e2e8f0'}}><thead><tr style={{borderBottom:'2px solid #4a5568', textAlign:'left'}}><th>Date/Time</th><th>Patient</th><th>Status</th><th>Action</th></tr></thead><tbody>{doctorAppointments.map(app => ( <tr key={app.id} style={{borderBottom:'1px solid #2d3748'}}><td style={{padding:'12px'}}>{app.date} <br/><span style={{color: '#ecc94b'}}>{app.time}</span></td><td style={{fontWeight:'bold'}}>{app.patientName}</td><td><span style={{background: app.status==='Completed'?'#48bb78':app.status==='Cancelled'?'#e53e3e':'#ecc94b', color:'black', padding:'2px 6px', borderRadius:'4px', fontSize:'0.7rem'}}>{app.status}</span></td><td>{app.status === 'Scheduled' && ( <div style={{display:'flex', gap:'5px'}}><button onClick={() => updateApptStatus(app.id, 'Completed')} style={{background:'#48bb78', border:'none', padding:'4px', cursor:'pointer'}} title="Complete">✅</button><button onClick={() => updateApptStatus(app.id, 'Cancelled')} style={{background:'#e53e3e', border:'none', padding:'4px', cursor:'pointer'}} title="Cancel">❌</button></div> )}</td></tr> ))}</tbody></table></div> ) : <div style={{textAlign: 'center', padding: '4rem'}}><p style={{color: '#a0aec0'}}>No appointments found.</p></div>}</div>
                                ) : (
                                    <div>
                                        <div className="info-card" style={{marginBottom: '15px', borderLeft: '4px solid #1193d4'}}><div style={{display:'flex', justifyContent:'space-between'}}><h2 style={{margin: 0}}>{selectedPatient.fullName}</h2>{selectedPatient.phoneNumber && selectedPatient.phoneNumber.startsWith('+') && <button onClick={openPatientEditor} style={{fontSize:'0.8rem', padding:'4px 8px'}}>Edit Profile</button>}</div><p>{selectedPatient.Age ? `${selectedPatient.Age} Yrs` : ''} {selectedPatient.Gender ? `• ${selectedPatient.Gender}` : ''} {selectedPatient.Department ? `• ${selectedPatient.Department}` : ''}</p></div>
                                        <div className="auth-tabs"><button onClick={() => setDoctorActionTab('clinicalView')} className={`auth-tab ${doctorActionTab === 'clinicalView' && 'active'}`}>360° View</button><button onClick={() => setDoctorActionTab('viewHistory')} className={`auth-tab ${doctorActionTab === 'viewHistory' && 'active'}`}>History</button><button onClick={() => setDoctorActionTab('addRecord')} className={`auth-tab ${doctorActionTab === 'addRecord' && 'active'}`}>Prescription</button><button onClick={() => setDoctorActionTab('updateLocation')} className={`auth-tab ${doctorActionTab === 'updateLocation' && 'active'}`}>Location</button></div>
                                        {doctorActionTab === 'clinicalView' && (<div className="info-card"><div style={{display: 'flex', gap: '10px', marginBottom: '15px', borderBottom: '1px solid #4a5568', paddingBottom: '10px'}}><button onClick={() => setActive360Tab('meds')} style={{background: 'none', border: 'none', color: active360Tab==='meds' ? '#63b3ed' : '#a0aec0', fontWeight: 'bold', cursor: 'pointer'}}>Meds</button><button onClick={() => setActive360Tab('labs')} style={{background: 'none', border: 'none', color: active360Tab==='labs' ? '#63b3ed' : '#a0aec0', fontWeight: 'bold', cursor: 'pointer'}}>Labs</button></div>{active360Tab === 'meds' && <ul style={{listStyle:'none', padding:0}}>{clinicalData.medications.length > 0 ? clinicalData.medications.map((m, i) => (<li key={i} style={{padding:'8px', borderBottom:'1px solid #2d3748'}}><strong style={{color:'#68d391'}}>{m.Drug_Name}</strong> - {m.Dosage}<br/><small>{m.Route}</small></li>)) : <p>No medications.</p>}</ul>}{active360Tab === 'labs' && <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '10px'}}>{clinicalData.labs.length > 0 ? clinicalData.labs.map((l, i) => (<div key={i} style={{background: '#2d3748', padding:'10px', borderRadius:'5px'}}><strong style={{display:'block'}}>{l.Test_Name}</strong><span style={{fontSize:'1.2rem', color: l.Report_Status==='Verified'?'#68d391':'#ecc94b'}}>{l.Test_Value}</span></div>)) : <p>No lab results.</p>}</div>}</div>)}
                                        {doctorActionTab === 'viewHistory' && (<div className="info-card"><div className="records-list" style={{maxHeight: '400px', overflowY: 'auto'}}><h4>Records</h4><ul>{selectedPatientRecords.length > 0 ? selectedPatientRecords.map((rec, i) => (<li key={`hr-${i}`}><strong>{new Date(rec.createdAt?.toDate()).toLocaleDateString()}:</strong> {rec.type === 'Prescription' ? 'Prescription Sent' : rec.diagnosis}</li>)) : <li>No records.</li>}</ul></div></div>)}
                                        
                                        {/* IMPROVED PRESCRIPTION WRITER UI */}
                                        {doctorActionTab === 'addRecord' && (
                                            <div className="form-card" style={{border: '1px solid #4a5568', padding: '0'}}>
                                                {/* Header */}
                                                <div style={{background: '#2d3748', padding: '15px', borderBottom: '1px solid #4a5568', borderRadius: '8px 8px 0 0'}}>
                                                    <h3 style={{margin: 0, color: 'white'}}>Prescription Builder</h3>
                                                </div>
                                                
                                                <div style={{padding: '20px'}}>
                                                    {/* Clinical Notes */}
                                                    <div style={{marginBottom: '20px'}}>
                                                        <label style={{color: '#a0aec0', fontSize: '0.9rem'}}>Clinical Diagnosis *</label>
                                                        <input type="text" value={diagnosis} onChange={e => setDiagnosis(e.target.value)} placeholder="e.g. Acute Bronchitis" style={{background: '#1a202c', border: '1px solid #4a5568', padding: '12px', width: '100%', borderRadius: '6px', color: 'white', marginTop: '5px'}} required />
                                                        
                                                        <label style={{color: '#a0aec0', fontSize: '0.9rem', marginTop: '10px', display: 'block'}}>Doctor's Notes</label>
                                                        <textarea value={observation} onChange={e => setObservation(e.target.value)} placeholder="Observations, Advice..." rows="2" style={{background: '#1a202c', border: '1px solid #4a5568', padding: '12px', width: '100%', borderRadius: '6px', color: 'white', marginTop: '5px'}}></textarea>
                                                    </div>

                                                    {/* Medicine Input Grid */}
                                                    <div style={{background: '#1a202c', padding: '15px', borderRadius: '8px', border: '1px dashed #4a5568'}}>
                                                        <label style={{color: '#63b3ed', fontSize: '0.9rem', fontWeight: 'bold', marginBottom: '10px', display: 'block'}}>ADD MEDICINE</label>
                                                        <div style={{display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 0.5fr', gap: '10px'}}>
                                                            <input list="drug-list" placeholder="Search Drug..." value={rxDrug} onChange={e => setRxDrug(e.target.value)} style={{padding: '10px', borderRadius: '4px'}} />
                                                            <datalist id="drug-list">
                                                                {pharmacyList.map((drug, i) => <option key={i} value={drug} />)}
                                                            </datalist>
                                                            <input type="text" placeholder="Dose (500mg)" value={rxDose} onChange={e => setRxDose(e.target.value)} style={{padding: '10px', borderRadius: '4px'}} />
                                                            <input type="text" placeholder="Freq (1-0-1)" value={rxFreq} onChange={e => setRxFreq(e.target.value)} style={{padding: '10px', borderRadius: '4px'}} />
                                                            <input type="number" placeholder="Qty" value={rxQty} onChange={e => setRxQty(e.target.value)} style={{padding: '10px', borderRadius: '4px'}} />
                                                        </div>
                                                        <button onClick={addMedicineRow} style={{marginTop: '10px', background: '#2b6cb0', color: 'white', width: '100%', padding: '10px', borderRadius: '4px', border: 'none', cursor: 'pointer', fontWeight: 'bold'}}>+ Add to List</button>
                                                    </div>

                                                    {/* Medicine Table List */}
                                                    {rxMedicines.length > 0 && (
                                                        <div style={{marginTop: '20px'}}>
                                                            <table style={{width: '100%', borderCollapse: 'collapse', color: '#e2e8f0', fontSize: '0.9rem'}}>
                                                                <thead>
                                                                    <tr style={{borderBottom: '1px solid #4a5568', textAlign: 'left', color: '#a0aec0'}}>
                                                                        <th style={{padding: '10px'}}>Medicine</th>
                                                                        <th>Dosage</th>
                                                                        <th>Freq</th>
                                                                        <th>Qty</th>
                                                                        <th>Action</th>
                                                                    </tr>
                                                                </thead>
                                                                <tbody>
                                                                    {rxMedicines.map((m, i) => (
                                                                        <tr key={i} style={{borderBottom: '1px solid #2d3748'}}>
                                                                            <td style={{padding: '10px', fontWeight: 'bold'}}>{m.drug}</td>
                                                                            <td>{m.dose}</td>
                                                                            <td>{m.freq}</td>
                                                                            <td>{m.qty}</td>
                                                                            <td>
                                                                                <button onClick={() => removeMedicineRow(i)} style={{background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.2rem'}}>🗑️</button>
                                                                            </td>
                                                                        </tr>
                                                                    ))}
                                                                </tbody>
                                                            </table>
                                                        </div>
                                                    )}

                                                    <button onClick={handleSavePrescription} style={{marginTop: '20px', width: '100%', padding: '15px', background: '#48bb78', color: 'white', border: 'none', borderRadius: '6px', fontSize: '1rem', fontWeight: 'bold', cursor: 'pointer'}}>
                                                        Sign & Send to Pharmacy
                                                    </button>
                                                </div>
                                            </div>
                                        )}
                                        {doctorActionTab === 'updateLocation' && (<form onSubmit={handleLocationUpdate} className="form-card"><select value={selectedState} onChange={e => setSelectedState(e.target.value)} required><option value="">Select State</option>{Object.keys(indianStatesAndDistricts).map(s => <option key={s} value={s}>{s}</option>)}</select><select value={selectedDistrict} onChange={e => setSelectedDistrict(e.target.value)} required disabled={!selectedState}><option value="">Select District</option>{selectedState && indianStatesAndDistricts[selectedState].map(d => <option key={d} value={d}>{d}</option>)}</select><button type="submit">Update Location</button>{locationFormMessage && <p className="error-message">{locationFormMessage}</p>}</form>)}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </main>

            {/* AI ASSISTANT */}
            {userProfile && (
                <AIAssistant 
                    userRole={userProfile.role} 
                    contextData={{
                        doctors: doctorList,
                        records: getCombinedTimeline(),
                        patientName: userProfile.fullName,
                        dept: userProfile.department
                    }}
                />
            )}
        </div>
    );
};

export default Dashboard;