# Dự báo tốc độ gió trung bình

Đồ án dự báo **tốc độ gió trung bình của ngày kế tiếp** tại trạm quan trắc. Cuối mỗi ngày, mô hình nhận những số đo đã có và trả về một giá trị tính bằng knot. Đây là bài toán **hồi quy** (dự đoán một số) trên **chuỗi thời gian** (các quan sát được sắp theo ngày).

## 1. Tệp và cách chạy

| Tệp | Công dụng |
|---|---|
| `Du_bao_toc_do_gio_trung_binh.ipynb` | Notebook gồm các ô văn bản, mã Python, bảng kết quả và biểu đồ. |
| `wind_dataset.csv` | Dữ liệu đầu vào. Mỗi dòng biểu diễn một ngày. Notebook cũng đọc tên cũ `wind_dataset(1).csv` nếu thiếu tệp này. |
| `requirements.txt` | Phiên bản các thư viện để chạy notebook. |
| `dashboard/index.html` | Trang HTML để xem kết quả thực nghiệm và tra cứu dự báo. |
| `dashboard/results.json` | Kết quả do notebook xuất. Tệp đi kèm repo để mở trang ngay. |

**VS Code:** Mở thư mục dự án và chạy `python -m pip install -r requirements.txt` trong môi trường Python của bạn. Chọn môi trường đó làm kernel rồi chọn **Run All**. Notebook được kiểm tra trên Python 3.12.

**Colab:** Mở notebook, tải CSV lên mục **Files** và chọn **Runtime → Run all**. Khi đã chạy xong, có thể đổi `demo_date` trong ô **Demo một ngày lịch sử** và chạy riêng ô đó.

[Nguồn Wind Speed Prediction Dataset trên Kaggle](https://www.kaggle.com/datasets/fedesoriano/wind-speed-prediction-dataset)

## 2. Từ điển dữ liệu

| Cột | Ý nghĩa trong đồ án | Đơn vị hoặc kiểu |
|---|---|---|
| `DATE` | Ngày quan trắc, dùng để sắp xếp và căn chỉnh chuỗi | Năm-tháng-ngày |
| `WIND` | Tốc độ gió trung bình trong ngày | knot (kt), 1 kt = 1,852 km/h |
| `IND` | Mã chỉ báo đi kèm lượng mưa | Phân loại |
| `RAIN` | Lượng giáng thủy trong ngày | mm |
| `IND.1` | Mã chỉ báo đi kèm nhiệt độ tối đa | Phân loại |
| `T.MAX` | Nhiệt độ không khí cao nhất | °C |
| `IND.2` | Mã chỉ báo đi kèm nhiệt độ tối thiểu | Phân loại |
| `T.MIN` | Nhiệt độ không khí thấp nhất | °C |
| `T.MIN.G` | Nhiệt độ tối thiểu sát mặt cỏ, ghi nhận lúc 09 giờ UTC | °C |

**IND** viết tắt của *indicator*. Các chữ số ở ba cột này biểu thị mã. Do ý nghĩa đầy đủ của từng mã trong bản CSV còn chưa được xác minh, notebook chỉ thống kê tần suất mã và dùng các số đo khí tượng làm đầu vào.

**NA / NaN** biểu thị ô thiếu. Giá trị số `0` vẫn là một giá trị được ghi trong tệp. Ví dụ, `RAIN = 0` cần được đọc cùng mã mưa khi muốn phân biệt ngày khô với lượng mưa ở mức vết.

## 3. Cách đọc tám phần của notebook

| Phần | Câu hỏi được giải đáp |
|---|---|
| 1. Packages Import | Cần những thư viện nào để xử lý bảng, vẽ hình, huấn luyện và tính sai số? |
| 2. Dataset Overview | CSV có những cột nào? Năm dòng đầu, kiểu dữ liệu và số ô có giá trị cho biết gì? |
| 3. Data Integration | Làm sao đưa các phép đo trong CSV về cùng chỉ mục ngày? |
| 4. Data Cleaning | Có ngày khuyết, ngày trùng, dòng trùng hoặc ô thiếu không? Đợt thiếu nhiệt độ dài nhất khi nào? |
| 5. Exploratory Data Analysis (EDA) | Gió phân bố thế nào, các phép đo cùng ngày liên hệ ra sao và gió hôm trước gần với gió ngày cần dự báo đến mức nào? |
| 6. Feature Engineering | Tạo đầu vào nào từ những ngày đã quan sát? |
| 7. Experiment | Các bộ đặc trưng đạt MAE bao nhiêu qua từng lượt kiểm định và mô hình nào được chọn? |
| 8. Results | Dự báo lệch bao nhiêu knot trên toàn tập test và vào từng nhóm ngày gió mạnh? |

**Đọc hình về dữ liệu thiếu.** CSV có 6.574 ngày liên tục từ 01/01/1961 đến 31/12/1978. Vùng tô từ 01/07 đến 31/12/1965 gồm **184 ngày** mà cả `T.MAX` và `T.MIN` đều thiếu. Đường nhiệt độ ngắt quãng, còn đường gió vẫn liên tục. Notebook giữ các ngày này khi tạo đặc trưng gió.

**Đọc thống kê và biểu đồ.** Trong `describe()`, `count` là số ô hợp lệ, `mean` là trung bình, `std` là độ lệch chuẩn mẫu. Các mốc 25%, 50% và 75% là các phân vị, trong đó 50% là trung vị. Histogram đếm số ngày theo từng khoảng tốc độ gió. Trong heatmap, hệ số Pearson *r* chạy từ −1 đến +1. Dấu cho biết chiều liên hệ, còn |r| càng gần 1 thì liên hệ tuyến tính càng mạnh. Heatmap tính trên các cặp số đo **cùng ngày**. Biểu đồ gió hai ngày liên tiếp dùng đường chéo để chỉ nơi dự báo giữ nguyên gió hôm trước khớp với quan trắc.

## 4. Ký hiệu thời gian và đặc trưng

Mỗi dòng của bảng `samples` mang ngày **d cần dự báo**. Gọi **y(d)** là tốc độ gió thực tế ngày d, **ŷ(d)** là giá trị mô hình dự báo vào cuối ngày d−1. **X** là tập các đặc trưng đầu vào. Trong code, `target` chính là y(d).

| Tên trong code | Cách tính cho ngày d |
|---|---|
| `wind_lag_1`, `wind_lag_2`, `wind_lag_3`, `wind_lag_7` | Gió đã đo cách ngày d lần lượt 1, 2, 3 và 7 ngày. `shift(k)` đưa giá trị từ k dòng trước vào dòng hiện tại. Trục ngày đã được kiểm tra liên tục. |
| `wind_mean_7` | Trung bình gió từ d−7 đến d−1. Code dịch một ngày trước rồi mới tính `rolling(7).mean()`. |
| `wind_change_1` | Gió ngày d−1 trừ gió ngày d−2, thử để đo ích lợi của xu hướng gần nhất. |
| `wind_std_7` | Độ lệch chuẩn mẫu của gió từ d−7 đến d−1, thử để đo ích lợi của độ biến động gần đây. |
| `month_sin`, `month_cos` | Hai tọa độ biểu diễn chu kỳ 12 tháng, giúp tháng 12 và tháng 1 nằm gần nhau. |
| `RAIN_lag_1`, `T.MAX_lag_1`, `T.MIN_lag_1`, `T.MIN.G_lag_1` | Lượng mưa và nhiệt độ của ngày d−1. |
| `base` / `extended` | Bộ đầu vào cơ bản gồm lịch sử gió và tháng. Bộ mở rộng bổ sung bốn đặc trưng thời tiết kể trên. Hai cấu hình thử nghiệm lần lượt thêm `wind_change_1` hoặc `wind_std_7` vào bộ mở rộng. |

**Ví dụ demo.** Nếu `demo_date = "1978-12-20"`, thì `wind_lag_1` lấy gió ngày 19/12, `wind_mean_7` lấy trung bình từ 13/12 đến hết 19/12, còn `target` lấy gió ngày 20/12 để chấm điểm. Dùng gió hoặc nhiệt độ thực đo của ngày 20/12 làm đầu vào sẽ gây **rò rỉ dữ liệu** (*data leakage*) vì thông tin đó chưa có lúc phát hành dự báo.

## 5. Từ điển thực nghiệm

| Thuật ngữ hoặc tên trong code | Vai trò |
|---|---|
| Train / test | Chia theo ngày cần dự báo. Khoảng 80% ngày đầu dùng để huấn luyện và chọn cấu hình, khoảng 20% cuối dành cho đánh giá. Bảy ngày đầu chuỗi chỉ cung cấp lịch sử vì chưa đủ đầu vào cho một mẫu dự báo. |
| Validation / fold | Một lượt kiểm định dùng giai đoạn trước để học và giai đoạn sau để chấm điểm. `TimeSeriesSplit(n_splits=3)` thực hiện ba lượt bên trong tập train, mở rộng dần cửa sổ học. Notebook ghi khoảng ngày và MAE của từng lượt, rồi tính trung bình. |
| Baseline | Mốc so sánh “gió ngày mai bằng gió hôm nay”, tức ŷ(d) = y(d−1). Bảng kiểm định cũng có Ridge chỉ dùng gió ngày trước và tháng làm mốc học máy đơn giản. |
| Pipeline | Chuỗi bước xử lý từ đầu vào đến mô hình. Mỗi lượt kiểm định tự học tham số tiền xử lý trên phần huấn luyện của lượt đó. |
| SimpleImputer | Điền ô thiếu bằng trung vị của từng đặc trưng. `add_indicator=True` thêm cờ 0/1 cho đặc trưng có thiếu khi fit. Những giá trị điền chỉ phục vụ mô hình. |
| StandardScaler | Chuẩn hóa đầu vào cho Ridge bằng trung bình và độ lệch chuẩn học từ phần huấn luyện. |
| Ridge | Hồi quy tuyến tính có phạt L2 để hạn chế hệ số quá lớn. `alpha=1.0` là mức phạt trong notebook. |
| Random Forest Regressor | Lấy trung bình dự báo của nhiều cây quyết định. Dùng 100 cây, độ sâu tối đa 8, ít nhất 5 mẫu ở mỗi lá. |
| Hyperparameter / seed | Siêu tham số là cấu hình đặt trước khi học, như số cây hay mức phạt. `SEED=42` cố định nguồn ngẫu nhiên của Random Forest để dễ tái lập. |
| fit / predict | `fit` học từ các mẫu đã biết nhãn. `predict` áp dụng mô hình đã học cho đầu vào mới. |
| neg_mean_absolute_error | scikit-learn trả về MAE mang dấu âm theo quy ước điểm lớn hơn tốt hơn. Notebook đổi dấu để đọc MAE theo đơn vị knot. |
| winner | Cấu hình học máy có MAE trung bình thấp nhất qua ba lượt kiểm định. Tên này được xác định trước khi chấm trên test. |

## 6. Đọc sai số và kết quả demo

Đặt **eᵢ = ŷᵢ − yᵢ**, với i là ngày thứ i và n là số ngày được đánh giá. Sai số dương nghĩa là dự báo cao hơn thực tế.

| Chỉ số | Công thức | Diễn giải |
|---|---|---|
| MAE | Σ abs(eᵢ) / n | Sai số tuyệt đối trung bình, tính bằng kt. MAE = 3 kt nghĩa là độ lệch tuyệt đối trung bình khoảng 3 kt. |
| RMSE | √(Σ eᵢ² / n) | Căn bậc hai của sai số bình phương trung bình, tính bằng kt. Những ngày sai nhiều có ảnh hưởng lớn hơn. |
| Giảm MAE so với cơ sở | 100 × (1 − MAE mô hình / MAE cơ sở) | Số dương biểu thị mức cải thiện. Giá trị 0 là ngang mốc cơ sở. |

**Σ** là tổng qua các ngày đánh giá, **abs** là trị tuyệt đối. Cả MAE và RMSE đều càng nhỏ càng tốt khi so trên cùng các ngày.

Bảng ngày gió mạnh lấy ngưỡng phân vị 90% của `target` trong tập train. Với các ngày test đạt ngưỡng, notebook tính số ngày, MAE và sai số trung bình có dấu cho hai tình huống. Gió vừa lên mức mạnh nếu hôm trước dưới ngưỡng, và mạnh hai ngày liên tiếp nếu cả hai ngày đạt ngưỡng. Sai số âm cho thấy trung bình mô hình dự báo thấp. Nhãn nhóm sử dụng quan trắc của ngày cần dự báo để phân tích sau khi chấm điểm.

Trong lần chạy đi kèm notebook, Random Forest dùng bộ mở rộng và `wind_change_1` được chọn. MAE kiểm định trung bình giảm từ **3,1141** xuống **3,1098 kt** khi thêm mức tăng gió. Thêm `wind_std_7` cho MAE **3,1142 kt** với Random Forest. Trên 1.315 ngày test, mô hình được chọn đạt MAE **3,014 kt**, giảm **9,73%** so với mốc gió ngày trước (**3,338 kt**). Trong 131 ngày gió mạnh (từ **16,66 kt**), MAE của mô hình là **6,04 kt**, cao hơn mốc **5,19 kt**. Chênh lệch MAE lớn nhất giữa hai phương án nằm ở 50 ngày gió mạnh liên tiếp (**4,91** so với **3,27 kt**).

Kết quả của bản này là phân tích tiếp nối trên giai đoạn test đã được báo cáo trước đó. Nguồn Kaggle mô tả số đo ngày của một trạm trong giai đoạn 1961–1978, song chưa nêu tên trạm hoặc giờ công bố các số đo ngày. Khi dùng cho dự báo thực tế, cần kiểm tra đầu vào có sẵn đúng giờ phát hành dự báo và đánh giá trên dữ liệu phù hợp.

Ô **Demo một ngày lịch sử** hiển thị gió ngày trước, dự báo của cấu hình đã chọn, gió thực tế và độ lệch tuyệt đối của một ngày. Đọc bảng MAE/RMSE để nhận xét trên toàn bộ tập test.

## 7. Mở trang HTML

Tại thư mục gốc của repo, chạy lệnh sau trong PowerShell hoặc terminal.

```sh
python -m http.server 8765 --bind 127.0.0.1 --directory dashboard
```

Mở [http://127.0.0.1:8765/](http://127.0.0.1:8765/). Trong VS Code, bạn cũng có thể mở `dashboard/index.html` bằng **Open with Live Server**. Trang đọc tệp JSON đi kèm và chạy trong trình duyệt, kể cả khi máy ngoại tuyến.

- Chọn **60 ngày đầu**, **60 ngày cuối**, **Toàn kỳ** hoặc nhập khoảng ngày riêng để xem biểu đồ. Bấm một điểm trên biểu đồ để cập nhật phần tra cứu.
- Đổi nhóm ngày gió mạnh để so sánh MAE và xem mô hình dự báo cao hay thấp hơn quan trắc.
- Mở bảng kiểm định để xem MAE từng fold và cấu hình được chọn. Tra cứu một ngày test bằng ô chọn ngày.

Khi cập nhật dữ liệu hoặc mô hình, chạy **Run All** từ thư mục repo. Ô **Xuất dữ liệu cho trang HTML** sẽ ghi lại `dashboard/results.json`. Tải lại trang để xem kết quả mới. Các giá trị hiển thị là dự báo trên tập kiểm tra lịch sử.
