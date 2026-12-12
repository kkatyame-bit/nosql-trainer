# Интеграции · Городской фестиваль

Клубы объединяют расписания. Анна хочет записаться через партнёра и получить один билет. Ты отвечаешь за договор между системами.

Обмен данными · HTTP, JSON, webhook, SSE, WebSocket, SOAP, GraphQL, gRPC, файлы и версионирование.

## Порядок работы

1. Открой [первую историю](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#http) и запиши в тетрадь прогноз. Можно [распечатать бланк](https://kkatyame-bit.github.io/nosql-trainer/integrations/workbook.pdf).
2. Открой «Изнутри», нажми на стрелку, объясни связь по значениям полей. Пройди две ветки по шагам и сохрани наблюдения. Восстанови схему из названий четырёх узлов и подпиши стрелки.
3. В тренажёре попробуй повторить одну бронь. Быстрый старт на стенде — GET и два одинаковых POST. Здесь и далее вымышленные значения для разных партнёров могут иметь разные форматы.
4. В разделе «Когда выбирать» измени требование. Ответь на вопрос для защиты. В тетради скачай работу в TXT. Для переноса записей сохрани копию JSON. Прикрепи рисунки отдельно.
5. Передай договор обмена. Укажи инициатора и получателя, способ передачи, путь или имя файла, поля и типы, пример успешного обмена, поведение при повторе и ошибке.

Проверяем правило бизнеса, путь данных, два сопоставимых опыта, обработку сбоя и обоснование выбора. По два балла за каждый пункт.

## Понятия для старта

- API — способ вызвать действие другой системы. Контракт описывает допустимые запросы, ответы и ошибки.
- HTTP — обмен запросом и ответом. Метод задаёт действие, путь называет ресурс, заголовки передают служебные поля, тело несёт данные. 2xx означает успех на данном этапе, 4xx — проблему с запросом, 5xx — сбой на стороне сервера или его зависимостей.
- JSON передаёт объекты и списки. "0042" — текст, 42 — число. Повтор идемпотентной операции сохраняет тот же ожидаемый эффект.
- При опросе клиент сам спрашивает о готовности. Webhook — обращение к адресу получателя при событии. SSE передаёт поток с сервера, WebSocket позволяет обеим сторонам отправлять сообщения.
- WSDL описывает веб-сервис, XSD задаёт структуру XML. Схема GraphQL перечисляет доступные поля. В gRPC клиент вызывает удалённую функцию по определению сервиса. SFTP используется для защищённого обмена файлами.

## 01 · [Куда отправить запрос?](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#http)

На экране йоги Y7 не хватает названия и числа мест. Покажи одну карточку, ничего не меняя.

API описывает договор между программами. В REST у ресурса есть адрес. GET читает, POST передаёт данные на обработку. Path называет ресурс, query уточняет выборку, заголовок передаёт служебную информацию.

**Что проследить**

Экран (Йога · Y7) → Каталог (id = Y7) → Карточка (1 место)

Ресурс — Карточка занятия доступна по адресу. Метод перед адресом говорит, что с ней сделать.

**Участники и порядок передачи**

Экран → HTTP API → Каталог → Экран

**Входные данные**

    GET /sessions/Y7 HTTP/1.1
    Accept: application/json

    200 OK
    {"id":"Y7","name":"Йога","seats":1}

**Сравни действия**

- POST /bookings
- GET /sessions/Y7
- GET /sessions

**Для защиты**

Что передашь для списка занятий клуба Б на конкретную дату? Как отличишь неизвестный ID от пустого списка?

[Изнутри](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#http/inside) · [Сравнить решения](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#http/choice) · [Открыть опыт](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#http/lab) · [Материал для углубления](https://www.rfc-editor.org/rfc/rfc9110.html)

## 02 · [Что сломалось в JSON?](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#contract)

Мобильная команда передаёт код участника 0042. Нули важны. Зафиксируй договор так, чтобы клиент не терял их.

OpenAPI задаёт операции, параметры и ответы. Схема описывает типы и обязательность. Строка "0042" отличается от числа 42. Пропущенное поле отличается от null.

**Что проследить**

Код партнёра (0042) → Правило (string · 4 цифры) → Карточка (member · 0042)

Схема — Инструкция для приёмки данных. Описывает обязательные поля, допустимые типы и формат.

**Участники и порядок передачи**

Приложение → Схема → Обработчик → Карточка

**Входные данные**

    type: object
    required: [member, lesson]
    properties:
      member: {type: string, pattern: "^[0-9]{4}$"}
      lesson: {type: string}
    additionalProperties: false

**Сравни действия**

- member = 42
- member = null
- member = "0042"

**Для защиты**

Опиши три отрицательных теста и ответ с указанием проблемного поля.

[Изнутри](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#contract/inside) · [Сравнить решения](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#contract/choice) · [Открыть опыт](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#contract/lab) · [Материал для углубления](https://spec.openapis.org/oas/v3.1.1.html)

## 03 · [Зависла кнопка оплаты](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#repeat)

После отправки брони пропал ответ. Клиент нажал ещё раз. Не создай второй билет.

Тайм-аут говорит только о том, что ответ не пришёл вовремя. Идемпотентность сохраняет эффект одного намерения при повторе. Сервер сопоставляет ключ, клиента и содержимое операции с результатом.

**Что проследить**

Анна (member = A42) → Попытка (ключ fest-42) → Бронь (R7 · Y7)

Идемпотентность — Повтор одной команды даёт один бизнес-результат. Как номер заказа на квитанции, ключ надо сохранить до повтора.

**Участники и порядок передачи**

Анна → API брони → Записи → Повтор

**Входные данные**

    POST /bookings
    Idempotency-Key: fest-42
    Content-Type: application/json

    {"member":"A42","lesson":"Y7"}

**Сравни действия**

- Тот же ключ и тело
- Новый ключ
- Тот же ключ, другой участник

**Для защиты**

Что хранить рядом с ключом, сколько времени и как проверить две одновременные попытки?

[Изнутри](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#repeat/inside) · [Сравнить решения](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#repeat/choice) · [Открыть опыт](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#repeat/lab) · [Материал для углубления](https://www.rfc-editor.org/rfc/rfc9110.html)

## 04 · [Кого пускают в кабинет?](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#rights)

У партнёра есть доступ к расписанию. Он пытается изменить чужую бронь. Укажи ожидаемый результат при действительном токене без нужного права.

OAuth 2.0 описывает делегирование доступа. Access token даёт разрешения в определённом контексте. Сервер проверяет также принадлежность объекта. В журнале сохраняй идентификатор запроса без секретов.

**Что проследить**

Партнёр (токен действителен) → Операция (PATCH) → Чужая бронь (R7 · без изменений)

Полномочие — Пропуск в здание и право открыть конкретный кабинет проверяют по отдельности.

**Участники и порядок передачи**

Партнёр → Шлюз → Проверка прав → Бронь

**Входные данные**

    PATCH /bookings/R7
    Authorization: Bearer <учебный токен>
    Разрешено только sessions:read

**Сравни действия**

- Достаточно токена
- Проверить права и объект
- Всегда вернуть 401

**Для защиты**

Чем отличаются 401 и 403? Какие поля нужны в журнале поддержки?

[Изнутри](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#rights/inside) · [Сравнить решения](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#rights/choice) · [Открыть опыт](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#rights/lab) · [Материал для углубления](https://www.rfc-editor.org/rfc/rfc6749)

## 05 · [Отчёт за пять минут](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#later)

Отчёт строится 5 минут, соединение клиента живёт 15 секунд. У мобильного приложения нет адреса для входящих уведомлений.

При опросе клиент сам спрашивает о состоянии операции. 202 Accepted означает, что запрос принят. Ссылка на статус и рекомендуемая пауза позволяют дождаться готовности.

**Что проследить**

Заявка (POST /exports) → Задание (J7 · running) → Файл (J7 · done)

Опрос статуса — Вместо ожидания у стойки получаем номер готовящегося отчёта и периодически проверяем его.

**Участники и порядок передачи**

Экран → Отчёты → Задание J7 → Экран

**Входные данные**

    POST /exports → 202
    Location: /jobs/J7
    Retry-After: 10
    GET /jobs/J7 → {"state":"running"}

**Сравни действия**

- Держать соединение
- Каждый раз POST
- 202 и опрос по J7

**Для защиты**

Нарисуй автомат состояний. Когда клиент перестаёт опрашивать и как показывает ошибку?

[Изнутри](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#later/inside) · [Сравнить решения](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#later/choice) · [Открыть опыт](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#later/lab) · [Материал для углубления](https://learn.microsoft.com/en-us/azure/architecture/patterns/asynchronous-request-reply)

## 06 · [Платёж пришёл дважды](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#hook)

Партнёр вызывает наш адрес после оплаты. Уведомление e7 повторилось после потери подтверждения. Начисли один абонемент.

Webhook — входящий HTTP-запрос от партнёра при событии. Контракт задаёт проверку подлинности, ID, повторы и срок ответа. Подтверждай после надёжного приёма.

**Что проследить**

Платёж (P19 · paid) → Уведомление (eventId = e7) → Абонемент (выдан один раз)

Webhook — Обратный вызов. Сервис, где произошло изменение, сам отправляет уведомление на заранее согласованный адрес.

**Участники и порядок передачи**

Платёжный сервис → Наш URL → Учёт оплат → Абонемент

**Входные данные**

    POST /payment-events
    {"eventId":"e7","payment":"P19","state":"paid"}

**Сравни действия**

- Проверить и учесть один раз
- Довериться любому POST
- Ждать следующий вызов

**Для защиты**

Как обработать опоздавшее pending после paid? Что сверять при пропуске уведомления?

[Изнутри](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#hook/inside) · [Сравнить решения](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#hook/choice) · [Открыть опыт](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#hook/lab) · [Материал для углубления](https://docs.github.com/en/webhooks/using-webhooks/best-practices-for-using-webhooks)

## 07 · [Табло у входа](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#sse)

Браузер показывает остаток мест. События приходят только с сервера. Нужен один HTTP-поток и восстановление после разрыва без ежесекундного опроса.

SSE передаёт текстовые события по HTTP от сервера к клиенту. EventSource умеет переподключаться. Для восстановления сервер должен понимать последнюю позицию или отдавать свежий снимок.

**Что проследить**

Табло (последний ID · 18) → Поток (события 18 и 19) → Экран (2 места)

SSE — Один HTTP-ответ остаётся открытым. Сервер посылает в него новые данные по мере изменений.

**Участники и порядок передачи**

Табло → Подписка → Обновления → Табло

**Входные данные**

    Content-Type: text/event-stream

    id: 18
    data: {"free":3}

    id: 19
    data: {"free":2}

**Сравни действия**

- GET каждую секунду
- SSE с ID событий
- Входящий webhook в браузер

**Для защиты**

Чем отличается короткий опрос от long polling? Как восстановить экран после пропуска трёх событий?

[Изнутри](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#sse/inside) · [Сравнить решения](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#sse/choice) · [Открыть опыт](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#sse/lab) · [Материал для углубления](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events)

## 08 · [Диспетчеры меняют зал](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#ws)

Два диспетчера одновременно отправляют команды и получают подтверждения по одному постоянному каналу.

WebSocket открывает двусторонний канал. Формат сообщений, подтверждения команд, восстановление и защита от устаревших правок — часть вашего договора.

**Что проследить**

Команда (c8 · зал B) → Состояние (4 → 5) → Экраны (зал B · v5)

Версия — Номер редакции состояния. Перед записью сервер проверяет, совпадает ли прочитанная редакция с текущей.

**Участники и порядок передачи**

Диспетчер → Канал → Координатор → Оба экрана

**Входные данные**

    {"commandId":"c8","room":"B","expectedVersion":4}
    {"commandId":"c8","state":"ok","version":5}

**Сравни действия**

- Один SSE-поток
- Отправлять без версии
- WebSocket и проверка версии

**Для защиты**

Как узнать об исполнении после разрыва до подтверждения?

[Изнутри](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#ws/inside) · [Сравнить решения](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#ws/choice) · [Открыть опыт](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#ws/lab) · [Материал для углубления](https://developer.mozilla.org/en-US/docs/Web/API/WebSocket)

## 09 · [Старая система бассейна](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#soap)

Бассейн прислал WSDL и XSD. Обмен требует SOAP 1.2 с операцией CheckPass. Клиент клуба работает с JSON.

WSDL описывает интерфейс, XSD — форму XML. Адаптер преобразует поля. SOAP Envelope содержит Body с операцией или Fault. Важны пространства имён и версия.

**Что проследить**

Клуб (id = "0042") → Операция (CheckPass) → Бассейн (решение о проходе)

Адаптер — Переводчик между форматами. WSDL описывает вызовы сервиса, XSD задаёт форму XML.

**Участники и порядок передачи**

Клуб → Адаптер → Бассейн → Клуб

**Входные данные**

    <s:Envelope xmlns:s="http://www.w3.org/2003/05/soap-envelope" xmlns:p="urn:pool">
     <s:Body><p:CheckPass><p:id>0042</p:id></p:CheckPass></s:Body>
    </s:Envelope>

**Сравни действия**

- Передать исходный JSON
- SOAP-адаптер по WSDL
- Любой XML

**Для защиты**

Сопоставь id, allowed и причину отказа. Как отличить просроченный билет от недоступного бассейна?

[Изнутри](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#soap/inside) · [Сравнить решения](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#soap/choice) · [Открыть опыт](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#soap/lab) · [Материал для углубления](https://www.w3.org/TR/soap12-part1/)

## 10 · [Мобильная афиша](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#graphql)

Приложению нужно выбрать только название и свободные места из типизированной схемы. Новый экран не должен требовать отдельного метода.

В GraphQL клиент выбирает поля из схемы. Резолвер получает данные для поля. Проверь errors даже при HTTP 200 и задай предел трудоёмкости.

**Что проследить**

Экран (name · seats) → Запрос (session) → Ответ (Йога · 1 место)

Резолвер — Функция, которая добывает значение поля, запрошенного клиентом.

**Участники и порядок передачи**

Экран → Схема → Резолвер → Ответ

**Входные данные**

    query { session { name seats } }
    {"data":{"session":{"name":"Йога","seats":1}}}

**Сравни действия**

- Выбрать name и seats
- Запросить freeSeats
- Получить всё и удалить поля

**Для защиты**

Почему один GraphQL-запрос может вызвать N+1 обращений к базе?

[Изнутри](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#graphql/inside) · [Сравнить решения](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#graphql/choice) · [Открыть опыт](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#graphql/lab) · [Материал для углубления](https://graphql.org/learn/queries/)

## 11 · [Проверка пропуска](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#grpc)

Два внутренних сервиса используют сгенерированные клиенты. Заверши вызов в бюджете 300 мс и сохрани совместимость старых клиентов.

gRPC вызывает операцию сервиса по контракту. В Protobuf поля имеют номера. Unary — один запрос и один ответ, поток может идти от клиента, сервера или с обеих сторон. Deadline ограничивает ожидание.

**Что проследить**

Турникет (Pass.id · поле 1) → Сервис (gate · поле 2) → Решение (Verdict)

Дедлайн — Предельный срок, к которому клиент готов принять результат. Сеть и преобразование данных тоже тратят время.

**Участники и порядок передачи**

Турникет → Клиент RPC → PassService → Турникет

**Входные данные**

    service PassService { rpc Check(Pass) returns (Verdict); }
    message Pass { string id = 1; string gate = 2; }

**Сравни действия**

- Переиспользовать поле 1
- Добавить поле 2 и deadline
- Ждать без ограничения

**Для защиты**

Что делать при DEADLINE_EXCEEDED и почему нельзя обещать отмену уже совершённой операции?

[Изнутри](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#grpc/inside) · [Сравнить решения](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#grpc/choice) · [Открыть опыт](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#grpc/lab) · [Материал для углубления](https://grpc.io/docs/what-is-grpc/core-concepts/)

## 12 · [Ночная сверка](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#file)

У партнёра нет API. В 02:00 он кладёт CSV на SFTP. В 02:01 файл ещё пишется. Загрузи пакет один раз.

Файловый обмен — договор о расписании, формате, признаке завершённости и сверке. SFTP переносит файл, но не гарантирует завершённую бизнес-загрузку.

**Что проследить**

Файл (visits-08.csv) → Импорт (0042 и 0043) → Отчёт (160 ₽)

Партия — Набор строк, который обрабатывают как одно поступление. Расширение .part предупреждает, что запись ещё идёт.

**Участники и порядок передачи**

Партнёр → SFTP → Импорт → Сверка

**Входные данные**

    visits-08.csv.part → visits-08.csv
    batchId=08 · UTF-8 · rows=2
    id;amountKop
    0042;12500
    0043;3500

**Сравни действия**

- Читать .part
- Добавлять при каждом чтении
- Дождаться готовности и сверить

**Для защиты**

Как сохранить ведущие нули, обработать неверную сумму и повтор файла с новым содержимым?

[Изнутри](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#file/inside) · [Сравнить решения](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#file/choice) · [Открыть опыт](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#file/lab) · [Материал для углубления](https://www.rfc-editor.org/rfc/rfc4180)

## 13 · [Партнёр меняет валюту](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#version)

В старой версии price=150 означает рубли. Новый поставщик прислал 15000 копеек. Старые клиенты ещё работают.

Маппинг описывает источник, целевое поле, тип, единицы и правило преобразования. Смена единиц под прежним именем ломает смысл даже при том же типе.

**Что проследить**

Поставщик (15 000 · RUB) → Адаптер (100 коп. за 1 ₽) → Экраны (150 ₽)

Версия договора — Две версии могут хранить одну цену в разных единицах. Запиши единицу измерения рядом с полем.

**Участники и порядок передачи**

Поставщик → Адаптер → API v1 и v2 → Экран

**Входные данные**

    { "amountMinor": 15000, "currency": "RUB" }
    v1.price = 150
    v2.amountMinor = 15000

**Сравни действия**

- Версионировать и проверить
- Передать число как есть
- Прочитать таблицу поставщика

**Для защиты**

Как проверить 15001 копейку, неизвестную валюту и отсутствие цены?

[Изнутри](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#version/inside) · [Сравнить решения](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#version/choice) · [Открыть опыт](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#version/lab) · [Материал для углубления](https://spec.openapis.org/oas/v3.1.1.html)

## 14 · [Партнёр перегружен](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#limits)

Провайдер вернул 429 с Retry-After 3 секунды. Пользователь готов ждать 2 секунды. Сохрани бюджет и не вызови шквал повторов.

Тайм-аут ограничивает один вызов, общий бюджет включает повторы и паузы. Retry с растущей задержкой и случайным разбросом помогает при временных ошибках. Один trace ID связывает этапы.

**Что проследить**

Запрос (t42 · Y7) → Пауза (3 секунды) → Экран (бюджет 2 с)

Бюджет времени — Всё время от нажатия до ответа. Ожидание повтора входит в этот же срок.

**Участники и порядок передачи**

Экран → Шлюз → Партнёр → Экран

**Входные данные**

    GET /sessions/Y7
    X-Request-ID: t42
    429 Too Many Requests
    Retry-After: 3

**Сравни действия**

- Повторить немедленно
- Ограничить ожидание
- Ждать в запросе 3 с

**Для защиты**

Какие этапы и измерения передать поддержке? Как отличить 429, 422 и 503?

[Изнутри](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#limits/inside) · [Сравнить решения](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#limits/choice) · [Открыть опыт](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#limits/lab) · [Материал для углубления](https://www.rfc-editor.org/rfc/rfc9110.html)

## 15 · [Шесть партнёров, три формата](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#exchange)

Пять клубов и бассейн отдают одни и те же посещения в трёх форматах. Нужен ночной отчёт. Онлайн-кассу менять нельзя.

Адаптер переводит договор одного участника. ESB или интеграционная платформа может централизовать маршруты и преобразования. В пакетной ETL данные извлекают, преобразуют и загружают, а CDC фиксирует изменения источника.

**Что проследить**

Бассейн (pool · 42) → Отчёт (два визита) ← Спортзал (gym · 42)

Составной ключ — Номер вместе с источником играет роль полного адреса. В разных клубах нумерация начинается заново.

**Участники и порядок передачи**

Партнёры → Адаптеры → Общая модель → Отчёт

**Входные данные**

    source=pool · externalId=42 · at=12:00+03:00
    source=gym · externalId=42 · at=09:00Z

**Сравни действия**

- Общий ID без источника
- Шесть записей прямо в кассу
- Адаптеры и пакетная сверка

**Для защиты**

Как перейти к обновлению за минуту и обработать удаление записи?

[Изнутри](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#exchange/inside) · [Сравнить решения](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#exchange/choice) · [Открыть опыт](https://kkatyame-bit.github.io/nosql-trainer/integrations/index.html#exchange/lab) · [Материал для углубления](https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer)

## Дополнительный кейс · 2ГИС в Postman

[Открыть занятие](https://kkatyame-bit.github.io/nosql-trainer/integrations/2gis.html) · [Коллекция для импорта](https://kkatyame-bit.github.io/nosql-trainer/integrations/2gis.postman_collection.json) · [Условия демо-ключа](https://docs.2gis.com/platform-manager/demo-key)

Помоги Анне выбрать кафе рядом с площадкой в Москве и рассчитать маршрут. Сначала установи настольный Postman и импортируй коллекцию. Выполни 00 без ключа. Демо-ключ 2ГИС доступен однократно и действует месяц. Создавай его к занятию, храни только в Local Vault как dgis-key. Не передавай секрет с работой.

Пройди 01–05, [покажи кафе в приложении](https://kkatyame-bit.github.io/nosql-trainer/integrations/meeting.html) через 06 или перенос JSON вручную, найди аптеки самостоятельно по документации и опиши контракт приложения. Сдай дополненный TXT из раздела «Сдать работу» на странице занятия. Реальные ответы требуют собственного доступа к API.
