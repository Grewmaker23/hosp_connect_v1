// src/Analytics.js
import React from 'react';

const Analytics = ({ data }) => {
  const totalCount = data.reduce((sum, item) => sum + item.count, 0);

  return (
    <div className="bar-chart">
      {data.map((item, index) => (
        <div key={index} className="bar-item">
          <span className="bar-label">{item.disease}</span>
          <div 
            className="bar" 
            style={{ width: `${(item.count / totalCount) * 100}%` }}
          >
            <span className="bar-count">{item.count}</span>
          </div>
        </div>
      ))}
    </div>
  );
};

export default Analytics;