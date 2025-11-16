class MetricsDashboard {
    constructor() {
        this.data = [];
        this.dates = {};
        this.currentChart = null;
        this.currentChartRow = null;
        this.init();
    }

    async init() {
        await this.loadData();
        this.renderTable();
        this.setupEventListeners();
        this.autoShowRevenueChart();
    }

    autoShowRevenueChart() {
        const revenueMetric = this.data.find(item => item.metric.includes('Выручка'));
        if (revenueMetric) {
            const firstRow = document.querySelector('#metricsTable tbody tr:first-child');
            if (firstRow) {
                this.handleRowClick(firstRow);
            }
        }
    }

    async loadData() {
        try {
            const response = await fetch('api.php');
            const result = await response.json();
            
            if (result.success) {
                this.data = result.data;
                console.log('Loaded table data:', this.data);
                if (result.dates_used) {
                    this.updateDatesDisplay(result.dates_used);
                }
            } else {
                console.error('Error loading data:', result.error);
            }
        } catch (error) {
            console.error('Error:', error);
        }
    }

    updateDatesDisplay(dates) {
        const container = document.querySelector('.container');
        const existingDatesInfo = document.getElementById('datesInfo');
        
        if (existingDatesInfo) {
            existingDatesInfo.remove();
        }
        
        if (dates && dates.today) {
            const today = new Date(dates.today);
            const formattedDate = today.toLocaleDateString('ru-RU', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric'
            });
            
            const datesInfo = document.createElement('div');
            datesInfo.id = 'datesInfo';
            datesInfo.className = 'dates-info';
            datesInfo.innerHTML = `
                <div class="dates-display">
                    <strong>Аналитика бизнес-показателей</strong> | 
                    Данные за 7 дней | 
                    Обновлено: ${formattedDate}
                </div>
            `;
            const h1 = document.querySelector('h1');
            h1.parentNode.insertBefore(datesInfo, h1.nextSibling);
        }
    }

    async loadAndShowChart(metricName, row) {
        try {
            console.log('Loading chart for:', metricName);
            const metricMap = {
                'Выручка, руб': 'Выручка',
                'Наличные': 'Наличные',
                'Безналичный расчет': 'Безналичный расчет',
                'Кредитные карты': 'Кредитные карты',
                'Средний чек, руб': 'Средний чек',
                'Средний гость, руб': 'Средний гость',
                'Удаления из чека (после оплаты), руб': 'Удаления из чека (после оплаты)',
                'Удаления из чека (до оплаты), руб': 'Удаления из чека (до оплаты)',
                'Количество чеков': 'Количество чеков',
                'Количество гостей': 'Количество гостей'
            };

            const apiMetricName = metricMap[metricName] || metricName.split(',')[0].trim();
            
            const response = await fetch(`api.php?action=chart&metric=${encodeURIComponent(apiMetricName)}`);
            const result = await response.json();
            
            console.log('Chart API response:', result);
            
            if (result.success && result.data && result.data.length > 0) {
                this.showChart(metricName, result.data, result.date_range, row);
            } else {
                console.error('No chart data available:', result);
                this.showErrorChart(metricName, 'No data available for chart', row);
            }
        } catch (error) {
            console.error('Error loading chart:', error);
            this.showErrorChart(metricName, error.message, row);
        }
    }

    formatDate(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString('ru-RU', {
            day: '2-digit',
            month: '2-digit',
            year:'numeric'
            
        });
    }

    formatNumber(num) {
        if (num === null || num === undefined) return 'N/A';
        return new Intl.NumberFormat('ru-RU').format(num);
    }

    getChangeClass(change) {
        if (change === 0) return 'neutral';
        if (change > 0) return 'positive';
        if (change < 0) return 'negative';
        return 'neutral';
    }

    formatPercentage(change) {
        if (change === 0) return '0%';
        return `${change > 0 ? '+' : ''}${change}%`;
    }

    renderTable() {
    const tbody = document.querySelector('#metricsTable tbody');
    
    if (this.data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="loading">Загрузка данных...</td></tr>';
        return;
    }

    tbody.innerHTML = this.data.map((row, index) => {
        const todayValue = this.formatNumber(row.today);
        const yesterdayValue = this.formatNumber(row.yesterday);
        const yesterdayChange = row.yesterday_change || 0;
        const yesterdayClass = this.getChangeClass(yesterdayChange);
        const yesterdayDisplay = `
            <div class="value-with-change">
                <div class="main-value">${yesterdayValue}</div>
                <div class="change-percentage ${yesterdayClass}">
                    ${this.formatPercentage(yesterdayChange)}
                </div>
            </div>
        `;

        const lastWeekValue = this.formatNumber(row.last_week);
        const lastWeekChange = row.last_week_change || 0;
        const lastWeekClass = this.getChangeClass(lastWeekChange);
        const lastWeekDisplay = `
            <div class="value-with-change">
                <div class="main-value">${lastWeekValue}</div>
            </div>
        `;

        return `
            <tr data-metric="${row.metric}" data-index="${index}">
                <td><strong>${row.metric}</strong></td>
                <td class="today-value">${todayValue}</td>
                <td class="yesterday-cell ${yesterdayClass}">${yesterdayDisplay}</td>
                <td class="last-week-cell ${lastWeekClass}">${lastWeekDisplay}</td>
            </tr>
        `;
    }).join('');
}

    setupEventListeners() {
        const tbody = document.querySelector('#metricsTable tbody');
        tbody.addEventListener('click', (e) => {
            const row = e.target.closest('tr');
            if (row && !row.classList.contains('chart-row')) {
                this.handleRowClick(row);
            }
        });
    }

    handleRowClick(row) {
        const metricName = row.dataset.metric;
        const chartRow = row.nextElementSibling;
        if (row.classList.contains('selected') && chartRow && chartRow.classList.contains('chart-row')) {
            this.closeChart(row);
        } else {
            this.openChart(metricName, row);
        }
    }

    openChart(metricName, row) {
        document.querySelectorAll('#metricsTable tbody tr').forEach(r => {
            r.classList.remove('selected');
            const existingChartRow = r.nextElementSibling;
            if (existingChartRow && existingChartRow.classList.contains('chart-row')) {
                existingChartRow.remove();
            }
        });

        row.classList.add('selected');
        this.loadAndShowChart(metricName, row);
    }

    closeChart(row) {
        row.classList.remove('selected');
        const chartRow = row.nextElementSibling;
        if (chartRow && chartRow.classList.contains('chart-row')) {
            chartRow.remove();
        }

        if (this.currentChart) {
            this.currentChart.destroy();
            this.currentChart = null;
        }
    }

    showChart(metricName, chartData, dateRange, row) {
        const existingChartRow = row.nextElementSibling;
        if (existingChartRow && existingChartRow.classList.contains('chart-row')) {
            existingChartRow.remove();
        }

        if (!chartData || chartData.length === 0) {
            this.showErrorChart(metricName, 'No data available', row);
            return;
        }

        console.log('Chart data for', metricName, ':', chartData);
        
        const categories = chartData.map(item => this.formatDate(item.date));
        const values = chartData.map(item => Number(item.value));

        if (this.currentChart) {
            this.currentChart.destroy();
        }

        const chartRow = document.createElement('tr');
        chartRow.className = 'chart-row';
        chartRow.innerHTML = `
    <td colspan="5">
        <div class="chart-container">
            <div class="chart-header">
                <h3>${metricName} - Изменения прошлой недели</h3>
                <button class="close-chart" onclick="metricsDashboard.closeChartByButton(this)">x Скрыть график</button>
            </div>
            <div class="chart" id="chart-${row.dataset.index}"></div>
        </div>
    </td>
`;

        row.parentNode.insertBefore(chartRow, row.nextSibling);

        let subtitleText = 'Последние 7 дней';
        if (dateRange && dateRange.start && dateRange.end) {
            const startDate = this.formatDate(dateRange.start);
            const endDate = this.formatDate(dateRange.end);
            subtitleText = `Период: ${startDate} - ${endDate}`;
        }

        this.currentChart = Highcharts.chart(`chart-${row.dataset.index}`, {
            chart: { 
                type: 'line',
                backgroundColor: '#f8f9fa',
                zoomType: 'x',
                height: 300
            },
            title: { 
                text: '',
                style: { 
                    fontSize: '16px', 
                    fontWeight: 'bold',
                    color: '#2c3e50'
                }
            },
            subtitle: {
                text: subtitleText,
                style: { fontSize: '12px', color: '#7f8c8d' }
            },
            xAxis: {
                categories: categories,
                crosshair: true,
                title: {
                    text: 'Даты'
                },
                labels: {
                    style: {
                        fontSize: '11px'
                    }
                }
            },
            yAxis: {
                title: { 
                    text: 'Значение',
                    style: { fontWeight: 'bold' }
                },
                labels: {
                    formatter: function() {
                        return Highcharts.numberFormat(this.value, 0, '', ' ');
                    }
                }
            },
            tooltip: {
                headerFormat: '<b>{point.key}</b><br>',
                pointFormat: '{series.name}: <b>{point.y:,.0f}</b>',
                shared: true,
                useHTML: true,
                backgroundColor: 'rgba(255, 255, 255, 0.95)',
                borderColor: '#3498db',
                borderRadius: 5
            },
            plotOptions: {
                line: {
                    dataLabels: {
                        enabled: false
                    },
                    enableMouseTracking: true,
                    marker: {
                        enabled: true,
                        radius: 4,
                        symbol: 'circle'
                    }
                }
            },
            series: [{
                name: metricName,
                data: values,
                color: '#3498db',
                lineWidth: 3,
                marker: {
                    enabled: true,
                    radius: 5,
                    symbol: 'circle',
                    fillColor: '#ffffff',
                    lineWidth: 2,
                    lineColor: '#3498db'
                }
            }],
            credits: {
                enabled: false
            },
            legend: {
                enabled: false
            }
        });

        console.log('Chart created successfully for:', metricName);
        this.currentChartRow = chartRow;
    }

    showErrorChart(metricName, error, row) {
        const existingChartRow = row.nextElementSibling;
        if (existingChartRow && existingChartRow.classList.contains('chart-row')) {
            existingChartRow.remove();
        }

        const chartRow = document.createElement('tr');
        chartRow.className = 'chart-row error';
        chartRow.innerHTML = `
            <td colspan="5">
                <div class="chart-container">
                    <h3 style="color: #e74c3c;">Ошибка загрузки данных: ${metricName}</h3>
                    <p>${error}</p>
                    <button class="close-chart" onclick="metricsDashboard.closeChartByButton(this)">✕ Скрыть</button>
                </div>
            </td>
        `;
        row.parentNode.insertBefore(chartRow, row.nextSibling);
        this.currentChartRow = chartRow;
    }

    closeChartByButton(button) {
        const chartRow = button.closest('.chart-row');
        const dataRow = chartRow.previousElementSibling;
        
        if (dataRow && dataRow.classList.contains('selected')) {
            dataRow.classList.remove('selected');
        }
        
        if (chartRow) {
            chartRow.remove();
        }

        if (this.currentChart) {
            this.currentChart.destroy();
            this.currentChart = null;
        }
    }
}

const metricsDashboard = new MetricsDashboard();