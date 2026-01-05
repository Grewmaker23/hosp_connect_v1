// src/AIAssistant.js
import React, { useState, useRef, useEffect } from 'react';
import './App.css'; 

const AIAssistant = ({ userRole, contextData }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [messages, setMessages] = useState([
        { sender: 'bot', text: `Hello! I am MedEx AI. How can I assist you today?` }
    ]);
    const [input, setInput] = useState('');
    const messagesEndRef = useRef(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(scrollToBottom, [messages]);

    const generateResponse = (text) => {
        const lowerText = text.toLowerCase();
        
        // 1. SYMPTOM CHECKER -> DOCTOR RECOMMENDATION (Patient)
        if (userRole === 'patient' && contextData.doctors) {
            const symptoms = {
                'heart': 'Cardiology', 'chest': 'Cardiology', 'breath': 'Cardiology',
                'head': 'Neurology', 'dizzy': 'Neurology', 'migraine': 'Neurology',
                'bone': 'Orthopedics', 'joint': 'Orthopedics', 'fracture': 'Orthopedics', 'pain': 'Orthopedics',
                'skin': 'Dermatology', 'rash': 'Dermatology', 'itch': 'Dermatology',
                'woman': 'Gynecology', 'period': 'Gynecology', 'pregnant': 'Gynecology',
                'sugar': 'General Medicine', 'fever': 'General Medicine', 'cold': 'General Medicine',
                'lung': 'Pulmonology', 'cough': 'Pulmonology'
            };

            for (const [key, dept] of Object.entries(symptoms)) {
                if (lowerText.includes(key)) {
                    // FIX: Check BOTH 'specialization' AND 'department'
                    const matches = contextData.doctors.filter(d => 
                        (d.specialization && d.specialization.includes(dept)) || 
                        (d.department && d.department.includes(dept))
                    );

                    if (matches.length > 0) {
                        const drNames = matches.map(d => `${d.name} (${d.availability})`).join(', ');
                        return `Based on your symptoms ("${key}"), I recommend seeing a specialist in **${dept}**. \n\nI found these doctors for you: ${drNames}.`;
                    }
                    return `It sounds like you might need a **${dept}** specialist, but I couldn't find one in the directory currently.`;
                }
            }
        }

        // 2. MEDICAL RECORDS QUERY (Patient)
        if (userRole === 'patient' && (lowerText.includes('report') || lowerText.includes('lab') || lowerText.includes('result') || lowerText.includes('history'))) {
            const labs = contextData.records?.filter(r => r.type === 'csv' || r.type === 'record');
            
            if (labs && labs.length > 0) {
                const recent = labs.slice(0, 3).map(r => 
                    `• ${new Date(r.date).toLocaleDateString()}: ${r.data.observation || r.data.diagnosis}`
                ).join('\n');
                return `Here are your recent medical records:\n${recent}`;
            }
            return "I couldn't find any recent medical records in your history. Please ensure your profile is linked.";
        }

        // 3. STAFF / DOCTOR QUERIES
        if (userRole === 'doctor' && lowerText.includes('patient')) {
            return `You are currently viewing ${contextData.patientName || 'no patient'}. Use the search bar to find a patient record.`;
        }

        // 4. GENERAL CHAT
        if (lowerText.includes('hello') || lowerText.includes('hi')) return "Hi there! I can help you find doctors, check your medical history, or explain medical terms.";
        if (lowerText.includes('thank')) return "You're welcome! Stay healthy.";
        if (lowerText.includes('help')) return "Try asking: 'I have chest pain', 'Show my last lab report', or 'Who is a cardiologist?'.";

        return "I'm still learning. Try describing your symptoms (e.g., 'chest pain', 'fever') or ask about your 'medical records'.";
    };

    const handleSend = (e) => {
        e.preventDefault();
        if (!input.trim()) return;

        const newMessages = [...messages, { sender: 'user', text: input }];
        setMessages(newMessages);
        setInput('');

        setTimeout(() => {
            const responseText = generateResponse(input);
            setMessages(prev => [...prev, { sender: 'bot', text: responseText }]);
        }, 600);
    };

    return (
        <>
            <button 
                onClick={() => setIsOpen(!isOpen)} 
                style={{
                    position: 'fixed', bottom: '20px', right: '20px',
                    width: '60px', height: '60px', borderRadius: '50%',
                    backgroundColor: '#1193d4', color: 'white', border: 'none',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.3)', cursor: 'pointer', zIndex: 1000,
                    fontSize: '30px', display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}
            >
                {isOpen ? '✕' : '🤖'}
            </button>

            {isOpen && (
                <div style={{
                    position: 'fixed', bottom: '90px', right: '20px',
                    width: '350px', height: '500px', backgroundColor: '#1a202c',
                    borderRadius: '12px', boxShadow: '0 5px 20px rgba(0,0,0,0.5)',
                    display: 'flex', flexDirection: 'column', border: '1px solid #4a5568', zIndex: 1000, overflow: 'hidden'
                }}>
                    <div style={{padding: '15px', background: '#2d3748', borderBottom: '1px solid #4a5568', color: 'white', fontWeight: 'bold'}}>
                        MedEx AI Assistant
                        <span style={{fontSize: '0.8rem', color: '#48bb78', marginLeft: '10px'}}>● Online</span>
                    </div>

                    <div style={{flex: 1, padding: '15px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '10px'}}>
                        {messages.map((msg, idx) => (
                            <div key={idx} style={{
                                alignSelf: msg.sender === 'user' ? 'flex-end' : 'flex-start',
                                backgroundColor: msg.sender === 'user' ? '#1193d4' : '#2d3748',
                                color: 'white', padding: '10px 14px', borderRadius: '12px',
                                maxWidth: '80%', fontSize: '0.9rem', lineHeight: '1.4', whiteSpace: 'pre-wrap'
                            }}>
                                {msg.text}
                            </div>
                        ))}
                        <div ref={messagesEndRef} />
                    </div>

                    <form onSubmit={handleSend} style={{padding: '10px', background: '#2d3748', display: 'flex', gap: '5px'}}>
                        <input 
                            type="text" 
                            value={input} 
                            onChange={(e) => setInput(e.target.value)} 
                            placeholder="Ask me anything..." 
                            style={{flex: 1, padding: '10px', borderRadius: '20px', border: 'none', outline: 'none'}}
                        />
                        <button type="submit" style={{background: '#48bb78', color: 'white', border: 'none', borderRadius: '50%', width: '35px', height: '35px', cursor: 'pointer'}}>➤</button>
                    </form>
                </div>
            )}
        </>
    );
};

export default AIAssistant;