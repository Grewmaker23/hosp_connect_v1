// src/GovernmentDashboard.js
import React, { useState, useEffect } from 'react';
import { auth, db } from './firebase';
import { collection, query, where, getDocs, orderBy } from "firebase/firestore";
import { signOut } from 'firebase/auth';
import Analytics from './Analytics';
import './App.css';

const GovernmentDashboard = ({ user }) => {
    const [migrantWorkers, setMigrantWorkers] = useState([]);
    const [selectedWorker, setSelectedWorker] = useState(null);
    const [workerHealthRecords, setWorkerHealthRecords] = useState([]);
    const [workerVaccinations, setWorkerVaccinations] = useState([]);
    const [workerLocations, setWorkerLocations] = useState([]);
    const [diseaseTrends, setDiseaseTrends] = useState([]);
    const [loading, setLoading] = useState(true);
    const [detailsLoading, setDetailsLoading] = useState(false);

    useEffect(() => {
        const fetchData = async () => {
            try {
                // FIX 1: Fetch all users and filter locally to get migrant workers
                const usersQuery = query(collection(db, 'users'));
                const usersSnapshot = await getDocs(usersQuery);
                const allUsers = usersSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

                // Filter for migrant workers based on the field being true
                const workers = allUsers.filter(u => u.isMigrantWorker === true);
                setMigrantWorkers(workers);
                
                // For debugging: log the fetched users
                console.log("Fetched All Users:", allUsers);
                console.log("Filtered Migrant Workers:", workers);

                // Fetch all health records
                const healthRecordsQuery = query(collection(db, 'healthRecords'));
                const healthRecordsSnapshot = await getDocs(healthRecordsQuery);
                const records = healthRecordsSnapshot.docs.map(doc => doc.data());
                
                // FIX 2: Aggregate disease data from the 'diagnosis' field
                const trends = records.reduce((acc, record) => {
                    const disease = record.diagnosis || 'Unspecified'; // Use diagnosis field
                    acc[disease] = (acc[disease] || 0) + 1;
                    return acc;
                }, {});

                const trendsArray = Object.keys(trends).map(key => ({
                    disease: key,
                    count: trends[key]
                }));
                setDiseaseTrends(trendsArray);

                // For debugging: log the fetched records and trends
                console.log("Fetched Health Records:", records);
                console.log("Aggregated Disease Trends:", trendsArray);

            } catch (error) {
                console.error("Error fetching data:", error);
            }
            setLoading(false);
        };
        fetchData();
    }, []);

    const fetchWorkerDetails = async (worker) => {
        setSelectedWorker(worker);
        setDetailsLoading(true);
        const hrQuery = query(collection(db, 'healthRecords'), where('patientId', '==', worker.id), orderBy('createdAt', 'desc'));
        const vaxQuery = query(collection(db, 'vaccinations'), where('patientId', '==', worker.id), orderBy('dateAdministered', 'desc'));
        const locQuery = query(collection(db, 'locationHistory'), where('patientId', '==', worker.id), orderBy('date', 'desc'));

        const [hrSnapshot, vaxSnapshot, locSnapshot] = await Promise.all([
            getDocs(hrQuery), getDocs(vaxQuery), getDocs(locQuery)
        ]);

        setWorkerHealthRecords(hrSnapshot.docs.map(doc => doc.data()));
        setWorkerVaccinations(vaxSnapshot.docs.map(doc => doc.data()));
        setWorkerLocations(locSnapshot.docs.map(doc => doc.data()));
        setDetailsLoading(false);
    };

    if (loading) {
        return ( <div className="loading-spinner-overlay"><div className="loading-spinner"></div></div> );
    }

    return (
        <>
            <header className="dashboard-header">
                <div>
                    <h2>Government Dashboard</h2>
                    <p style={{color: '#a0aec0'}}>Welcome, {user.fullName}</p>
                </div>
                <button onClick={() => signOut(auth)}>Sign Out</button>
            </header>

            {/* NEW: Analytics and KPI Section */}
            <div className="gov-dashboard-header">
                <h1 style={{margin: 0}}>Health Analytics for Migrant Workers</h1>
                <p>Overview of key health metrics and disease trends.</p>
            </div>
            <div className="kpi-grid">
                <div className="kpi-card">
                    <h4>Total Registered Workers</h4>
                    <p className="kpi-number">{migrantWorkers.length}</p>
                    <p className="kpi-subtitle">Total individuals in the system</p>
                </div>
                <div className="kpi-card">
                    <h4>Disease Cases Reported</h4>
                    <p className="kpi-number">{diseaseTrends.reduce((sum, item) => sum + item.count, 0)}</p>
                    <p className="kpi-subtitle">Total health records submitted</p>
                </div>
            </div>
            
            <div className="info-card" style={{ marginTop: '2rem' }}>
                <h3 className="section-title">Disease Trend by Type</h3>
                <Analytics data={diseaseTrends} />
            </div>
            
            {/* Existing Layout for Worker Details */}
            <main style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, 1fr) 2fr', gap: '2rem', marginTop: '2rem' }}>
                <div className="info-card">
                    <h3 className="section-title">Migrant Workers ({migrantWorkers.length})</h3>
                    <div className="records-list" style={{maxHeight: '70vh', overflowY: 'auto'}}>
                        <ul>
                        {migrantWorkers.map(worker => (
                            <li 
                                key={worker.id} 
                                onClick={() => fetchWorkerDetails(worker)} 
                                style={{
                                    cursor: 'pointer',
                                    backgroundColor: selectedWorker?.id === worker.id ? '#1193d4' : '',
                                }}
                            >
                                <p style={{margin: 0, fontWeight: '600'}}>{worker.fullName}</p>
                                <p style={{margin: 0, fontSize: '0.9rem', color: selectedWorker?.id === worker.id ? 'white' : '#a0aec0'}}>{worker.phoneNumber}</p>
                            </li>
                        ))}
                        </ul>
                    </div>
                </div>
                
                <div>
                    {selectedWorker ? (
                        detailsLoading ? <div className="loading-spinner-overlay" style={{height: 'auto', background: 'none'}}><div className="loading-spinner"></div></div> : (
                        <div style={{maxHeight: '80vh', overflowY: 'auto'}}>
                            <div className="info-card">
                                <h3 className="section-title">Profile: {selectedWorker.fullName}</h3>
                                <p><strong>DOB:</strong> {selectedWorker.dob}</p>
                                <p><strong>Gender:</strong> {selectedWorker.gender}</p>
                                <p><strong>Address:</strong> {selectedWorker.address}</p>
                                <p><strong>Allergies:</strong> {selectedWorker.allergies}</p>
                                <p><strong>Blood Group:</strong> {selectedWorker.bloodGroup}</p>
                            </div>
                            <div className="info-card">
                                <h3 className="section-title">Health Records</h3>
                                <div className="records-list"><ul>{workerHealthRecords.length > 0 ? workerHealthRecords.map((rec, i) => <li key={i}><strong>{new Date(rec.createdAt?.toDate()).toLocaleDateString()}:</strong> {rec.observation}</li>) : <li>No records found.</li>}</ul></div>
                            </div>
                             <div className="info-card">
                                <h3 className="section-title">Vaccinations</h3>
                                <div className="records-list"><ul>{workerVaccinations.length > 0 ? workerVaccinations.map((vax, i) => <li key={i}><strong>{vax.dateAdministered}:</strong> {vax.vaccineName}</li>) : <li>No records found.</li>}</ul></div>
                            </div>
                            <div className="info-card">
                                <h3 className="section-title">Location History</h3>
                                <div className="records-list"><ul>{workerLocations.length > 0 ? workerLocations.map((loc, i) => <li key={i}><strong>{new Date(loc.date).toLocaleDateString()}:</strong> {loc.district}, {loc.state}</li>) : <li>No records found.</li>}</ul></div>
                            </div>
                        </div>
                    )) : (
                        <div className="info-card" style={{textAlign: 'center', padding: '4rem', display: 'flex', alignItems: 'center', justifyContent: 'center', height: '70vh'}}>
                            <p style={{color: '#a0aec0'}}>Select a worker from the list to view their complete details.</p>
                        </div>
                    )}
                </div>
            </main>
        </>
    );
};

export default GovernmentDashboard;