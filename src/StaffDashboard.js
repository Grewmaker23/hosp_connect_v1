// src/StaffDashboard.js
import React from 'react';
import { auth } from './firebase';
import PharmacyDashboard from './PharmacyDashboard';
import LaundryDashboard from './LaundryDashboard';
import CSSDDashboard from './CSSDDashboard';
import './App.css';

const StaffDashboard = ({ user }) => {
    
    // Helper to render the correct view based on Department
    const renderDepartmentView = () => {
        const dept = user.department; // e.g., "Pharmacy", "Laundry"

        if (dept === 'Pharmacy') {
            return <PharmacyDashboard user={user} />;
        } 
        else if (dept === 'Laundry') {
            return <LaundryDashboard user={user} />;
        } 
        else if (dept === 'CSSD') {
            return <CSSDDashboard user={user} />;
        }
        else {
            return (
                <div className="info-card" style={{textAlign: 'center', marginTop: '50px'}}>
                    <h3>Department Not Configured</h3>
                    <p>Your profile is listed as <strong>{dept}</strong>, but no dashboard is available for this department yet.</p>
                </div>
            );
        }
    };

    return (
        <div className="dashboard-layout">
            {/* SHARED STAFF HEADER */}
            <header className="dashboard-header">
                <div>
                    <h2>{user.department} Portal</h2>
                    <p style={{color: '#a0aec0'}}>
                        Staff: <strong>{user.fullName}</strong>
                    </p>
                </div>
                <button onClick={() => auth.signOut()}>Sign Out</button>
            </header>

            {/* DEPARTMENT SPECIFIC CONTENT */}
            <main style={{padding: '20px'}}>
                {renderDepartmentView()}
            </main>
        </div>
    );
};

export default StaffDashboard;