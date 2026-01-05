// src/DataSeeder.js
import React, { useState } from 'react';
import { db } from './firebase';
import { doc, writeBatch, serverTimestamp } from 'firebase/firestore';

const DataSeeder = () => {
    const [status, setStatus] = useState('');
    const [loading, setLoading] = useState(false);

    // --- HELPER FUNCTIONS ---
    const readFile = (file) => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = (e) => reject(e);
            reader.readAsText(file);
        });
    };

    const parseCSV = (text) => {
        const lines = text.split('\n').filter(line => line.trim() !== '');
        const headers = lines[0].split(',').map(h => h.trim());
        return lines.slice(1).map(line => {
            // Regex to handle commas inside quotes
            const values = line.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/);
            const obj = {};
            headers.forEach((header, i) => {
                obj[header] = values[i] ? values[i].replace(/^"|"$/g, '').trim() : '';
            });
            return obj;
        });
    };

    const chunkArray = (array, size) => {
        const chunked = [];
        for (let i = 0; i < array.length; i += size) {
            chunked.push(array.slice(i, i + size));
        }
        return chunked;
    };

    const uploadBatch = async (collectionName, data, idField, prefix = '') => {
        const chunks = chunkArray(data, 400); 
        let count = 0;
        
        for (const chunk of chunks) {
            const batch = writeBatch(db);
            chunk.forEach((row, i) => {
                let docId = row[idField] || `${prefix}${Date.now()}_${i}`;
                if (!idField && collectionName === 'clinicalRecords') {
                     docId = `${prefix}${row.Patient_ID || 'UNK'}_${Date.now()}_${i}_${Math.floor(Math.random()*1000)}`;
                }
                const docRef = doc(db, collectionName, docId);
                batch.set(docRef, { ...row, importedAt: serverTimestamp() });
            });
            await batch.commit();
            count += chunk.length;
            setStatus(`Uploading ${collectionName}... (${count} records)`);
        }
        return count;
    };

    // --- NEW: DOCTOR DIRECTORY UPLOAD ---
    const handleDoctorUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setLoading(true);
        setStatus('Importing Doctor Directory...');
        try {
            const text = await readFile(file);
            const data = parseCSV(text);
            
            const formattedData = data.map(row => ({
                doctorId: row['Doctor ID'],
                name: row['Doctor Name'],
                specialization: row['Specialization'],
                department: row['Department'],
                qualification: row['Qualification'],
                experience: row['Years of Experience'],
                shift: {
                    type: row['Shift Type'],
                    start: row['Shift Start Time'],
                    end: row['Shift End Time']
                },
                availability: row['Availability Status'],
                room: row['Consultation Room'],
                contact: {
                    phone: row['Contact Number'],
                    email: row['Email ID']
                },
                isEmergencyOnCall: row['Emergency On-Call'] === 'Yes',
                opdDays: row['OPD Days'],
                branch: row['Hospital Branch'],
                lastUpdated: serverTimestamp()
            }));

            await uploadBatch('doctorDirectory', formattedData, 'doctorId');
            setStatus(`Success! Uploaded ${data.length} doctors to Directory.`);
        } catch (err) { setStatus(`Error: ${err.message}`); }
        setLoading(false);
    };

    // --- EXISTING IMPORT HANDLERS ---
    const handlePatientUpload = async (e) => {
        const file = e.target.files[0]; if (!file) return; setLoading(true);
        try { const data = parseCSV(await readFile(file)); await uploadBatch('patientRecords', data, 'Patient_ID'); setStatus(`Uploaded ${data.length} patients.`); } catch (err) { setStatus(`Error: ${err.message}`); } setLoading(false);
    };
    const handlePharmacyUpload = async (e) => {
        const file = e.target.files[0]; if (!file) return; setLoading(true);
        try { const data = parseCSV(await readFile(file)); const inventory = {}; data.forEach(row => { const item = row.Medicine_Issued; if (!item) return; if (!inventory[item]) inventory[item] = 0; inventory[item] += parseInt(row.Quantity || 0) + 50; }); const batch = writeBatch(db); Object.keys(inventory).forEach(key => { batch.set(doc(db, 'pharmacyInventory', key), { name: key, quantity: inventory[key], batch: 'IMP-2024', expiry: '2025-12-31', updatedAt: serverTimestamp() }); }); await batch.commit(); setStatus('Success! Pharmacy Inventory Updated.'); } catch (err) { setStatus(`Error: ${err.message}`); } setLoading(false);
    };
    const handleLaundryUpload = async (e) => {
        const file = e.target.files[0]; if (!file) return; setLoading(true);
        try { const data = parseCSV(await readFile(file)); const totals = { 'Bedsheet': 0, 'Patient Gown': 0, 'Towel': 0 }; data.forEach(row => { totals['Bedsheet'] += parseInt(row.Bedsheets_Used || 0); totals['Patient Gown'] += parseInt(row.Gowns_Used || 0); totals['Towel'] += parseInt(row.Linens_Used || 0); }); const batch = writeBatch(db); Object.keys(totals).forEach(key => { batch.set(doc(db, 'laundryInventory', key), { itemName: key, cleanCount: Math.floor(totals[key] * 0.6), inUseCount: Math.floor(totals[key] * 0.3), inWashCount: Math.floor(totals[key] * 0.1), updatedAt: serverTimestamp() }); }); await batch.commit(); setStatus('Success! Laundry Inventory Updated.'); } catch (err) { setStatus(`Error: ${err.message}`); } setLoading(false);
    };
    const handleCSSDUpload = async (e) => {
        const file = e.target.files[0]; if (!file) return; setLoading(true);
        try { const data = parseCSV(await readFile(file)); const formattedData = data.map(row => ({ setName: row.Equipment_Type, status: row.Sterilization_Status === 'Completed' ? 'Sterile' : 'In Sterilization', location: row.Sterilization_Method, Patient_ID: row.Patient_ID })); await uploadBatch('surgicalInventory', formattedData, null, 'KIT-'); setStatus(`Uploaded ${data.length} CSSD records.`); } catch (err) { setStatus(`Error: ${err.message}`); } setLoading(false);
    };
    const handleClinicalUpload = async (e, type) => {
        const file = e.target.files[0]; if (!file) return; setLoading(true);
        try { const data = parseCSV(await readFile(file)); const typedData = data.map(row => ({ ...row, recordType: type })); await uploadBatch('clinicalRecords', typedData, null, `${type.toUpperCase()}-`); setStatus(`Uploaded ${data.length} ${type} records.`); } catch (err) { setStatus(`Error: ${err.message}`); } setLoading(false);
    };

    return (
        <div className="form-card" style={{ maxWidth: '800px', margin: '20px auto', border: '2px dashed #4299e1', textAlign: 'center' }}>
            <h2 style={{color: '#fff'}}>System Data Seeder</h2>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px', marginTop: '20px', textAlign: 'left' }}>
                <div style={{background: '#2d3748', padding: '15px', borderRadius: '8px'}}>
                    <h4 style={{color: '#63b3ed', marginTop:0}}>1. Core Data</h4>
                    <label style={{display:'block', marginTop:'10px', color:'#ecc94b'}}>Doctor Directory (NEW)</label>
                    <input type="file" accept=".csv" onChange={handleDoctorUpload} disabled={loading} />
                    <label style={{display:'block', marginTop:'15px'}}>Patient Master</label>
                    <input type="file" accept=".csv" onChange={handlePatientUpload} disabled={loading} />
                    <label style={{display:'block', marginTop:'10px'}}>Pharmacy Data</label>
                    <input type="file" accept=".csv" onChange={handlePharmacyUpload} disabled={loading} />
                    <label style={{display:'block', marginTop:'10px'}}>Laundry Data</label>
                    <input type="file" accept=".csv" onChange={handleLaundryUpload} disabled={loading} />
                    <label style={{display:'block', marginTop:'10px'}}>CSSD Data</label>
                    <input type="file" accept=".csv" onChange={handleCSSDUpload} disabled={loading} />
                </div>
                <div style={{background: '#2d3748', padding: '15px', borderRadius: '8px'}}>
                    <h4 style={{color: '#68d391', marginTop:0}}>2. Clinical Records</h4>
                    <label style={{display:'block', marginTop:'10px'}}>Lab Data</label>
                    <input type="file" accept=".csv" onChange={(e) => handleClinicalUpload(e, 'lab')} disabled={loading} />
                    <label style={{display:'block', marginTop:'10px'}}>Pathology Data</label>
                    <input type="file" accept=".csv" onChange={(e) => handleClinicalUpload(e, 'pathology')} disabled={loading} />
                    <label style={{display:'block', marginTop:'10px'}}>Medications</label>
                    <input type="file" accept=".csv" onChange={(e) => handleClinicalUpload(e, 'medication')} disabled={loading} />
                    <label style={{display:'block', marginTop:'10px'}}>Diet/Food</label>
                    <input type="file" accept=".csv" onChange={(e) => handleClinicalUpload(e, 'diet')} disabled={loading} />
                </div>
            </div>
            {status && <div style={{ marginTop: '20px', padding: '15px', background: '#2c5282', borderRadius: '5px', color: 'white', fontWeight: 'bold' }}>{status}</div>}
        </div>
    );
};

export default DataSeeder;