const express = require('express');
const cors = require('cors');
const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const routes = require('./routes');
app.use('/api', routes);

const path = require('path');
// CAD 파일 등 업로드된 파일을 /files/... 경로로 제공
app.use('/files', express.static(path.join(__dirname, 'uploads')));

app.get('/', (req, res) => {
    res.send('Workflow System API');
});

const db = require('./models');

// Sync Database — force: false 로 기존 데이터 보존 (스키마 변경은 migrate.js 사용)
db.sequelize.sync({ force: false }).then(() => {
    console.log('Database connected and synced');
}).catch((err) => {
    console.warn('DB sync warning (non-fatal):', err.message);
});

app.listen(port, () => {
    console.log(`Server is running on port: ${port}`);
});
