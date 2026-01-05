// src/PatientDetails.js
import React, { useState, useEffect } from 'react';
import { db } from './firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';

const PatientDetails = ({ patient, onBack }) => {
  const [activeTab, setActiveTab] = useState('meds');
  const [records, setRecords] = useState({
    medications: [],
    labs: [],
    pathology: [],
    diet: []
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchClinicalData = async () => {
      setLoading(true);
      try {
        // Query the "clinicalRecords" collection for this specific Patient ID
        const q = query(
          collection(db, 'clinicalRecords'), 
          where('Patient_ID', '==', patient.Patient_ID)
        );
        const snapshot = await getDocs(q);
        
        const data = { medications: [], labs: [], pathology: [], diet: [] };

        snapshot.forEach(doc => {
          const record = doc.data();
          // Sort based on the 'recordType' tag we added in DataSeeder
          if (record.recordType === 'medication') data.medications.push(record);
          else if (record.recordType === 'lab') data.labs.push(record);
          else if (record.recordType === 'pathology') data.pathology.push(record);
          else if (record.recordType === 'diet') data.diet.push(record);
        });

        setRecords(data);
      } catch (error) {
        console.error("Error fetching patient details:", error);
      }
      setLoading(false);
    };

    if (patient) fetchClinicalData();
  }, [patient]);

  return (
    <div className="dashboard-layout">
      {/* HEADER: Patient Demographics from Patient_Master */}
      <div className="dashboard-header">
        <div>
          <button onClick={onBack} style={{marginRight: '15px', padding: '5px 10px', cursor: 'pointer'}}>← Back</button>
          <h2 style={{display: 'inline-block'}}>{patient.Name} ({patient.Patient_ID})</h2>
          <p style={{color: '#a0aec0', marginTop: '5px'}}>
            {patient.Age} yrs • {patient.Gender} • {patient.Department} • Doc: {patient.Doctor_Assigned}
          </p>
        </div>
      </div>

      {/* TABS */}
      <div className="auth-tabs" style={{justifyContent: 'flex-start', marginTop: '20px'}}>
        <button className={`auth-tab ${activeTab === 'meds' ? 'active' : ''}`} onClick={() => setActiveTab('meds')}>Medications</button>
        <button className={`auth-tab ${activeTab === 'labs' ? 'active' : ''}`} onClick={() => setActiveTab('labs')}>Lab Results</button>
        <button className={`auth-tab ${activeTab === 'diet' ? 'active' : ''}`} onClick={() => setActiveTab('diet')}>Diet Plan</button>
        <button className={`auth-tab ${activeTab === 'path' ? 'active' : ''}`} onClick={() => setActiveTab('path')}>Pathology</button>
      </div>

      <div className="info-card" style={{marginTop: '20px'}}>
        {loading ? <p>Loading clinical records...</p> : (
          <>
            {/* VIEW 1: MEDICATIONS */}
            {activeTab === 'meds' && (
              <table style={{width: '100%', color: '#e2e8f0'}}>
                <thead>
                  <tr style={{textAlign: 'left', borderBottom: '1px solid #4a5568'}}>
                    <th>Drug Name</th><th>Dosage</th><th>Freq</th><th>Route</th>
                  </tr>
                </thead>
                <tbody>
                  {records.medications.map((m, i) => (
                    <tr key={i} style={{borderBottom: '1px solid #2d3748'}}>
                      <td style={{padding: '10px', fontWeight: 'bold', color: '#63b3ed'}}>{m.Drug_Name}</td>
                      <td>{m.Dosage}</td>
                      <td>{m.Frequency}</td>
                      <td>{m.Route}</td>
                    </tr>
                  ))}
                  {records.medications.length === 0 && <tr><td colSpan="4" style={{padding:'20px', textAlign:'center'}}>No active medications found.</td></tr>}
                </tbody>
              </table>
            )}

            {/* VIEW 2: LAB RESULTS */}
            {activeTab === 'labs' && (
              <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '15px'}}>
                {records.labs.map((lab, i) => (
                  <div key={i} style={{background: '#2d3748', padding: '15px', borderRadius: '8px', borderLeft: lab.Report_Status === 'Verified' ? '4px solid #48bb78' : '4px solid #ecc94b'}}>
                    <h4 style={{margin: 0}}>{lab.Test_Name}</h4>
                    <p style={{fontSize: '1.5rem', fontWeight: 'bold', margin: '10px 0'}}>
                      {lab.Test_Value} <span style={{fontSize: '0.9rem', color: '#a0aec0'}}>{lab.Units}</span>
                    </p>
                    <span style={{fontSize: '0.8rem', padding: '2px 6px', borderRadius: '4px', background: lab.Report_Status === 'Verified' ? '#48bb78' : '#ecc94b', color: 'black'}}>
                      {lab.Report_Status}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* VIEW 3: DIET */}
            {activeTab === 'diet' && records.diet.length > 0 && (
               <div style={{background: '#2d3748', padding: '20px', borderRadius: '8px'}}>
                 <h3>Diet Type: <span style={{color: '#f6e05e'}}>{records.diet[0].Diet_Type}</span></h3>
                 <p><strong>Calories/Day:</strong> {records.diet[0].Calories_per_Day}</p>
                 <p><strong>Frequency:</strong> {records.diet[0].Meal_Frequency}</p>
                 <p><strong>Prescribed By:</strong> {records.diet[0].Prescribed_By}</p>
               </div>
            )}

             {/* VIEW 4: PATHOLOGY */}
             {activeTab === 'path' && (
               <div>
                 {records.pathology.map((p, i) => (
                   <div key={i} style={{marginBottom: '15px', paddingBottom: '15px', borderBottom: '1px solid #4a5568'}}>
                     <h4 style={{color: '#fc8181'}}>{p.Specimen_Type} Specimen</h4>
                     <p><strong>Findings:</strong> {p.Findings}</p>
                     <p><strong>Comments:</strong> {p.Pathologist_Comment}</p>
                     <p style={{fontSize: '0.9rem', color: '#a0aec0'}}>Status: {p.Verification_Status}</p>
                   </div>
                 ))}
               </div>
             )}
          </>
        )}
      </div>
    </div>
  );
};

export default PatientDetails;