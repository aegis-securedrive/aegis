import React from 'react';

// 1. Move data out of the JSX for better readability
const FEATURE_DATA = [
  {
    id: 1,
    title: "Secure File Storage",
    description: "Files are locally encrypted. Only you have access to them.",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" fill="currentColor" viewBox="0 0 16 16">
        <path d="M5.338 1.59a61 61 0 0 0-2.837.856.48.48 0 0 0-.328.39c-.554 4.157.726 7.19 2.253 9.188a10.7 10.7 0 0 0 2.287 2.233c.346.244.652.42.893.533q.18.085.293.118a1 1 0 0 0 .101.025 1 1 0 0 0 .1-.025q.114-.034.294-.118c.24-.113.547-.29.893-.533a10.7 10.7 0 0 0 2.287-2.233c1.527-1.997 2.807-5.031 2.253-9.188a.48.48 0 0 0-.328-.39c-.651-.213-1.75-.56-2.837-.855C9.552 1.29 8.531 1.067 8 1.067c-.53 0-1.552.223-2.662.524zM5.072.56C6.157.265 7.31 0 8 0s1.843.265 2.928.56c1.11.3 2.229.655 2.887.87a1.54 1.54 0 0 1 1.044 1.262c.596 4.477-.787 7.795-2.465 9.99a11.8 11.8 0 0 1-2.517 2.453 7 7 0 0 1-1.048.625c-.28.132-.581.24-.829.24s-.548-.108-.829-.24a7 7 0 0 1-1.048-.625 11.8 11.8 0 0 1-2.517-2.453C1.928 10.487.545 7.169 1.141 2.692A1.54 1.54 0 0 1 2.185 1.43 63 63 0 0 1 5.072.56"/>
        <path d="M10.854 5.146a.5.5 0 0 1 0 .708l-3 3a.5.5 0 0 1-.708 0l-1.5-1.5a.5.5 0 1 1 .708-.708L7.5 7.793l2.646-2.647a.5.5 0 0 1 .708 0"/>
      </svg>
    )
  },
  {
    id: 2,
    title: "Private and Public Sharing",
    description: "Share files and folders with friends or make them public.",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" fill="currentColor" class="bi bi-share" viewBox="0 0 16 16">
        <path d="M13.5 1a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3M11 2.5a2.5 2.5 0 1 1 .603 1.628l-6.718 3.12a2.5 2.5 0 0 1 0 1.504l6.718 3.12a2.5 2.5 0 1 1-.488.876l-6.718-3.12a2.5 2.5 0 1 1 0-3.256l6.718-3.12A2.5 2.5 0 0 1 11 2.5m-8.5 4a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3m11 5.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3"/>
      </svg>
    )
  },
  {
    id: 3,
    title: "Multi-Level Protection",
    description: "Your data is protected at all levels. We never store raw files, passwords or keys.",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" fill="currentColor" class="bi bi-layers" viewBox="0 0 16 16">
        <path d="M8.235 1.559a.5.5 0 0 0-.47 0l-7.5 4a.5.5 0 0 0 0 .882L3.188 8 .264 9.559a.5.5 0 0 0 0 .882l7.5 4a.5.5 0 0 0 .47 0l7.5-4a.5.5 0 0 0 0-.882L12.813 8l2.922-1.559a.5.5 0 0 0 0-.882zm3.515 7.008L14.438 10 8 13.433 1.562 10 4.25 8.567l3.515 1.874a.5.5 0 0 0 .47 0zM8 9.433 1.562 6 8 2.567 14.438 6z"/>
      </svg>
    )
  }
];

const FeatureCard = ({ title, description, icon }) => (
  <article className="p-10 bg-[#1e1e1e] border border-[#757780]/30 hover:border-[#b5172c] transition-all group relative overflow-hidden h-full">
    <div className="w-14 h-14 border border-[#b5172c]/30 flex items-center justify-center mb-8 group-hover:bg-[#b5172c]/10 transition-colors text-[#b5172c]">
      {typeof icon === 'string' ? (
        <span className="material-symbols-outlined text-3xl">{icon}</span>
      ) : (
        icon
      )}
    </div>
    <h3 className="font-mono font-black text-white text-xl mb-4 uppercase tracking-wider">
      {title}
    </h3>
    <p className="font-sans text-[#A0A0A0] text-base leading-relaxed font-bold tracking-wide">
      {description}
    </p>
      </article>
);

export default function Features({ id }) {
  return (
    <section id={id} className="py-35 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {FEATURE_DATA.map((feature) => (
            <FeatureCard 
              key={feature.id} 
              {...feature} 
            />
          ))}
        </div>
      </div>
    </section>
  );
}