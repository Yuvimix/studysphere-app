-- StudySphere SQL 4/4: Seed 16 Board & Stream Subjects

-- 11. Seed full Class 9–12 / UP Board / CBSE / PCM / PCB / Commerce / Arts Subjects
insert into public.subjects (id, name, hi_name, icon, grad, description, sort_order, boards, classes, streams) values
  ('phy', 'Physics', 'भौतिक विज्ञान', '⚡', 'linear-gradient(135deg,#0ea5e9,#2563eb)', 'Mechanics, Optics, Electrostatics', 1, '["UP Board","CBSE"]'::jsonb, '["Class 11","Class 12","Dropper"]'::jsonb, '["PCM","PCB","PCMB"]'::jsonb),
  ('chem', 'Chemistry', 'रसायन विज्ञान', '🧪', 'linear-gradient(135deg,#10b981,#0d9488)', 'Organic, Inorganic & Physical', 2, '["UP Board","CBSE"]'::jsonb, '["Class 11","Class 12","Dropper"]'::jsonb, '["PCM","PCB","PCMB"]'::jsonb),
  ('math', 'Mathematics', 'गणित', '∑', 'linear-gradient(135deg,#f59e0b,#ea580c)', 'Algebra, Calculus, Matrices, Vectors', 3, '["UP Board","CBSE"]'::jsonb, '["Class 9","Class 10","Class 11","Class 12","Dropper"]'::jsonb, '["PCM","PCMB","Commerce"]'::jsonb),
  ('bio', 'Biology', 'जीव विज्ञान', '🧬', 'linear-gradient(135deg,#14b8a6,#0ea5e9)', 'NCERT Line-by-Line · NEET', 4, '["UP Board","CBSE"]'::jsonb, '["Class 11","Class 12","Dropper"]'::jsonb, '["PCB","PCMB"]'::jsonb),
  ('sci', 'Science', 'विज्ञान', '🔬', 'linear-gradient(135deg,#06b6d4,#10b981)', 'Physics, Chemistry & Biology (9–10)', 5, '["UP Board","CBSE"]'::jsonb, '["Class 9","Class 10"]'::jsonb, '[]'::jsonb),
  ('sst', 'Social Science', 'सामाजिक विज्ञान', '🌍', 'linear-gradient(135deg,#f97316,#f59e0b)', 'History, Geography, Civics & Eco', 6, '["UP Board","CBSE"]'::jsonb, '["Class 9","Class 10"]'::jsonb, '[]'::jsonb),
  ('eng', 'English', 'अंग्रेज़ी', '📖', 'linear-gradient(135deg,#6366f1,#0ea5e9)', 'Prose, Poetry & Grammar', 7, '["UP Board","CBSE"]'::jsonb, '["Class 9","Class 10","Class 11","Class 12"]'::jsonb, '["PCM","PCB","PCMB","Commerce","Arts"]'::jsonb),
  ('hin', 'Hindi', 'हिन्दी', '✍️', 'linear-gradient(135deg,#ec4899,#f97316)', 'गद्य, पद्य और व्याकरण', 8, '["UP Board","CBSE"]'::jsonb, '["Class 9","Class 10","Class 11","Class 12"]'::jsonb, '["PCM","PCB","PCMB","Commerce","Arts"]'::jsonb),
  ('cs', 'Computer / IT', 'कंप्यूटर / आईटी', '💻', 'linear-gradient(135deg,#3b82f6,#6366f1)', 'Python, SQL & IT Basics', 9, '["UP Board","CBSE"]'::jsonb, '["Class 9","Class 10","Class 11","Class 12"]'::jsonb, '["PCM","PCMB","Commerce"]'::jsonb),
  ('acc', 'Accountancy', 'लेखाशास्त्र', '📊', 'linear-gradient(135deg,#059669,#0284c7)', 'Ledger, Partnership & Company Accounts', 10, '["UP Board","CBSE"]'::jsonb, '["Class 11","Class 12"]'::jsonb, '["Commerce"]'::jsonb),
  ('bst', 'Business Studies', 'व्यवसाय अध्ययन', '💼', 'linear-gradient(135deg,#0d9488,#0891b2)', 'Management, Marketing & Finance', 11, '["UP Board","CBSE"]'::jsonb, '["Class 11","Class 12"]'::jsonb, '["Commerce"]'::jsonb),
  ('eco', 'Economics', 'अर्थशास्त्र', '📈', 'linear-gradient(135deg,#10b981,#f59e0b)', 'Micro, Macro & Indian Economy', 12, '["UP Board","CBSE"]'::jsonb, '["Class 11","Class 12"]'::jsonb, '["Commerce","Arts"]'::jsonb),
  ('hist', 'History', 'इतिहास', '🏛️', 'linear-gradient(135deg,#d97706,#b45309)', 'Ancient, Medieval & Modern History', 13, '["UP Board","CBSE"]'::jsonb, '["Class 11","Class 12"]'::jsonb, '["Arts"]'::jsonb),
  ('geo', 'Geography', 'भूगोल', '🗺️', 'linear-gradient(135deg,#0ea5e9,#059669)', 'Physical & Human Geography', 14, '["UP Board","CBSE"]'::jsonb, '["Class 11","Class 12"]'::jsonb, '["Arts"]'::jsonb),
  ('pol', 'Political Science', 'राजनीति विज्ञान', '⚖️', 'linear-gradient(135deg,#6366f1,#2563eb)', 'Constitution & World Politics', 15, '["UP Board","CBSE"]'::jsonb, '["Class 11","Class 12"]'::jsonb, '["Arts"]'::jsonb),
  ('soc', 'Sociology', 'समाजशास्त्र', '👥', 'linear-gradient(135deg,#8b5cf6,#06b6d4)', 'Society, Culture & Social Change', 16, '["UP Board","CBSE"]'::jsonb, '["Class 11","Class 12"]'::jsonb, '["Arts"]'::jsonb)
on conflict (id) do update set
  boards = excluded.boards,
  classes = excluded.classes,
  streams = excluded.streams,
  sort_order = excluded.sort_order;
