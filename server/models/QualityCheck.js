module.exports = (sequelize, DataTypes) => {
    const QualityCheck = sequelize.define('QualityCheck', {
        inspector: {
            type: DataTypes.STRING,
            allowNull: false
        },
        checkDate: {
            type: DataTypes.DATE,
            defaultValue: DataTypes.NOW
        },
        result: {
            type: DataTypes.ENUM('Pass', 'Fail', 'Pending'),
            defaultValue: 'Pending'
        },
        comments: {
            type: DataTypes.TEXT
        },
        checkItems: {
            // JSON stringified array of { label, checked, note }
            type: DataTypes.TEXT,
            defaultValue: '[]'
        },
        category: {
            // 검수 유형: 'incoming' (수입검사), 'process' (공정검사), 'final' (최종검사)
            type: DataTypes.ENUM('incoming', 'process', 'final'),
            defaultValue: 'process'
        }
    });

    return QualityCheck;
};
