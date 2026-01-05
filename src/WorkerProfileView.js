// src/WorkerProfileView.js
import React from 'react';
import './App.css';

const WorkerProfileView = ({ worker }) => {
    return (
        <div className="info-card">
            <h3 className="section-title">Profile: {worker.fullName}</h3>
            <p><strong>Phone:</strong> {worker.phoneNumber}</p>
            {worker.skills && <p><strong>Skills:</strong> {worker.skills.join(', ')}</p>}
            <p><strong>Address:</strong> {worker.address || 'N/A'}</p>
        </div>
    );
};

export default WorkerProfileView;