<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST');
header('Access-Control-Allow-Headers: Content-Type');

$host = 'localhost';
$dbname = 'analytics';
$username = 'root';
$password = '';

try {
    $pdo = new PDO("mysql:host=$host;dbname=$dbname;charset=utf8mb4", $username, $password);
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    
    $today = date('Y-m-d');
    $yesterday = date('Y-m-d', strtotime('-1 day'));
    $lastWeekSameDay = date('Y-m-d', strtotime('-7 days'));

    if (isset($_GET['action']) && $_GET['action'] === 'chart' && isset($_GET['metric'])) {
        getChartData($pdo, $_GET['metric']);
    } else {
        getTableData($pdo, $today, $yesterday, $lastWeekSameDay);
    }
    
} catch(PDOException $e) {
    echo json_encode([
        'success' => false,
        'error' => 'Database error: ' . $e->getMessage()
    ]);
}

function getTableData($pdo, $today, $yesterday, $lastWeekSameDay) {
    $query = "
        SELECT 
            date,
            Наличные,
            Безналичный_расчет,
            Кредитные_карты,
            Средний_чек,
            Средний_гость,
            Удаления_из_чека_после_оплаты,
            Удаления_из_чека_до_оплаты,
            Количество_чеков,
            Количество_гостей,
            (Наличные + Безналичный_расчет + Кредитные_карты) as Выручка
        FROM metrics 
        WHERE date IN (?, ?, ?)
        ORDER BY date DESC
    ";
    
    $stmt = $pdo->prepare($query);
    $stmt->execute([$today, $yesterday, $lastWeekSameDay]);
    $data = $stmt->fetchAll(PDO::FETCH_ASSOC);
    $organizedData = [];
    foreach ($data as $row) {
        $organizedData[$row['date']] = $row;
    }
    
    $response = [
        'success' => true,
        'data' => [
            [
                'metric' => 'Выручка, руб',
                'today' => $organizedData[$today]['Выручка'] ?? 0,
                'yesterday' => $organizedData[$yesterday]['Выручка'] ?? 0,
                'last_week' => $organizedData[$lastWeekSameDay]['Выручка'] ?? 0
            ],
            [
                'metric' => 'Наличные',
                'today' => $organizedData[$today]['Наличные'] ?? 0,
                'yesterday' => $organizedData[$yesterday]['Наличные'] ?? 0,
                'last_week' => $organizedData[$lastWeekSameDay]['Наличные'] ?? 0
            ],
            [
                'metric' => 'Безналичный расчет',
                'today' => $organizedData[$today]['Безналичный_расчет'] ?? 0,
                'yesterday' => $organizedData[$yesterday]['Безналичный_расчет'] ?? 0,
                'last_week' => $organizedData[$lastWeekSameDay]['Безналичный_расчет'] ?? 0
            ],
            [
                'metric' => 'Кредитные карты',
                'today' => $organizedData[$today]['Кредитные_карты'] ?? 0,
                'yesterday' => $organizedData[$yesterday]['Кредитные_карты'] ?? 0,
                'last_week' => $organizedData[$lastWeekSameDay]['Кредитные_карты'] ?? 0
            ],
            [
                'metric' => 'Средний чек, руб',
                'today' => $organizedData[$today]['Средний_чек'] ?? 0,
                'yesterday' => $organizedData[$yesterday]['Средний_чек'] ?? 0,
                'last_week' => $organizedData[$lastWeekSameDay]['Средний_чек'] ?? 0
            ],
            [
                'metric' => 'Средний гость, руб',
                'today' => $organizedData[$today]['Средний_гость'] ?? 0,
                'yesterday' => $organizedData[$yesterday]['Средний_гость'] ?? 0,
                'last_week' => $organizedData[$lastWeekSameDay]['Средний_гость'] ?? 0
            ],
            [
                'metric' => 'Удаления из чека (после оплаты), руб',
                'today' => $organizedData[$today]['Удаления_из_чека_после_оплаты'] ?? 0,
                'yesterday' => $organizedData[$yesterday]['Удаления_из_чека_после_оплаты'] ?? 0,
                'last_week' => $organizedData[$lastWeekSameDay]['Удаления_из_чека_после_оплаты'] ?? 0
            ],
            [
                'metric' => 'Удаления из чека (до оплаты), руб',
                'today' => $organizedData[$today]['Удаления_из_чека_до_оплаты'] ?? 0,
                'yesterday' => $organizedData[$yesterday]['Удаления_из_чека_до_оплаты'] ?? 0,
                'last_week' => $organizedData[$lastWeekSameDay]['Удаления_из_чека_до_оплаты'] ?? 0
            ],
            [
                'metric' => 'Количество чеков',
                'today' => $organizedData[$today]['Количество_чеков'] ?? 0,
                'yesterday' => $organizedData[$yesterday]['Количество_чеков'] ?? 0,
                'last_week' => $organizedData[$lastWeekSameDay]['Количество_чеков'] ?? 0
            ],
            [
                'metric' => 'Количество гостей',
                'today' => $organizedData[$today]['Количество_гостей'] ?? 0,
                'yesterday' => $organizedData[$yesterday]['Количество_гостей'] ?? 0,
                'last_week' => $organizedData[$lastWeekSameDay]['Количество_гостей'] ?? 0
            ]
        ]
    ];

    foreach ($response['data'] as &$row) {
        $row['yesterday_change'] = $row['yesterday'] != 0 
            ? round((($row['today'] - $row['yesterday']) / $row['yesterday']) * 100, 1)
            : 0;
        
        $row['last_week_change'] = $row['last_week'] != 0
            ? round((($row['today'] - $row['last_week']) / $row['last_week']) * 100, 1)
            : 0;
    }
    
    echo json_encode($response, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
}

function getChartData($pdo, $metric) {
    date_default_timezone_set('Europe/Moscow');

    $columnMap = [
        'Выручка' => 'Выручка',
        'Выручка, руб' => 'Выручка',
        'Наличные' => 'Наличные',
        'Безналичный расчет' => 'Безналичный_расчет',
        'Безналичный_расчет' => 'Безналичный_расчет',
        'Кредитные карты' => 'Кредитные_карты', 
        'Кредитные_карты' => 'Кредитные_карты',
        'Средний чек' => 'Средний_чек',
        'Средний чек, руб' => 'Средний_чек',
        'Средний гость' => 'Средний_гость',
        'Средний гость, руб' => 'Средний_гость',
        'Удаления из чека (после оплаты)' => 'Удаления_из_чека_после_оплаты',
        'Удаления из чека (после оплаты), руб' => 'Удаления_из_чека_после_оплаты',
        'Удаления из чека (до оплаты)' => 'Удаления_из_чека_до_оплаты',
        'Удаления из чека (до оплаты), руб' => 'Удаления_из_чека_до_оплаты',
        'Количество чеков' => 'Количество_чеков',
        'Количество гостей' => 'Количество_гостей'
    ];
    
    $columnName = $columnMap[$metric] ?? null;
    
    if (!$columnName) {
        error_log("Invalid metric requested: " . $metric);
        echo json_encode(['success' => false, 'error' => 'Invalid metric: ' . $metric]);
        return;
    }
    
    $startDate = date('Y-m-d', strtotime('-6 days'));
    $endDate = date('Y-m-d');
    
    error_log("Chart data range: $startDate to $endDate for metric: $metric");
    if ($metric === 'Выручка' || $metric === 'Выручка, руб') {
        $query = "
            SELECT 
                date,
                (Наличные + Безналичный_расчет + Кредитные_карты) as value
            FROM metrics 
            WHERE date BETWEEN ? AND ?
            ORDER BY date
        ";
    } else {
        $query = "
            SELECT 
                date,
                $columnName as value
            FROM metrics 
            WHERE date BETWEEN ? AND ?
            ORDER BY date
        ";
    }
    
    $stmt = $pdo->prepare($query);
    $stmt->execute([$startDate, $endDate]);
    $chartData = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    error_log("Found " . count($chartData) . " data points for chart");
    
    echo json_encode([
        'success' => true,
        'metric' => $metric,
        'data' => $chartData,
        'date_range' => [
            'start' => $startDate,
            'end' => $endDate
        ]
    ], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
}
?>