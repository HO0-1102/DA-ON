import { LightningElement, track } from 'lwc';
import getCalculatedLabelData from '@salesforce/apex/NutritionLabelController.getCalculatedLabelData';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';

export default class NutritionLabel extends LightningElement {
    @track labelRecord = { 
        sobjectType: 'Nutrition_Data__c',
        Input_Base__c: '100g 기준', 
        Name: '', 
        Serving_Size_Weight_g__c: null,
        Unit_Weight_g__c: null,
        Display_Protein_DV__c: false 
    };
    
    @track validationMessage = ''; // 토스트 대신 화면에 띄울 메시지 변수
    isInitialized = false;
    
    get baseOptions() {
        return [
            { label: '100g 기준', value: '100g 기준' },
            { label: '1회 섭취량 기준', value: '1회 섭취량 기준' },
            { label: '단위 중량(낱개) 기준', value: '단위 중량(낱개) 기준' }
        ];
    }

    renderedCallback() {
        if (!this.isInitialized) {
            this.drawLabel(false);
            this.isInitialized = true;
        }
    }

    handleInput(event) {
        // 사용자가 입력을 수정하면 에러 메시지를 지웁니다.
        this.validationMessage = '';

        const field = event.target.dataset.id;
        const value = event.target.type === 'checkbox' ? 
                        event.target.checked : 
                        (event.detail.value !== undefined ? event.detail.value : event.target.value);
        
        this.labelRecord = { ...this.labelRecord, [field]: value };
        
        // 실시간으로 라벨의 수치 텍스트는 업데이트 (데이터가 없어도 구조는 유지)
        this.drawLabel(false); 
    }

    /**
     * [미리보기] 필수값 유효성 검사
     */
    async handlePreview() {
        this.validationMessage = ''; 

        // 1. LWC 표준 유효성 체크 (HTML required 속성 등 확인)
        const allValid = [...this.template.querySelectorAll('lightning-input, lightning-combobox')]
            .reduce((validSoFar, inputCmp) => {
                inputCmp.reportValidity();
                return validSoFar && inputCmp.checkValidity();
            }, true);

        if (!allValid) {
            this.validationMessage = '입력 항목에 오류가 있습니다. 빨간색 경고를 확인해주세요.';
            return;
        }

        // 2. 비즈니스 로직 및 수치 정합성 체크
        const rec = this.labelRecord;
    
        // 탄수화물 vs 당류
        if (parseFloat(rec.Total_Sugars_Input_g__c) > parseFloat(rec.Total_Carb_Input_g__c)) {
            this.validationMessage = '총 당류는 총 탄수화물 함량보다 클 수 없습니다.';
            return;
        }
    
        // 총 당류 vs 첨가당
        if (parseFloat(rec.Added_Sugars_Input_g__c) > parseFloat(rec.Total_Sugars_Input_g__c)) {
            this.validationMessage = '첨가당은 총 당류 함량보다 클 수 없습니다.';
            return;
        }

        // 지방 vs 포화지방+트랜스지방
        const fatSum = (parseFloat(rec.Saturated_Fat_Input_g__c) || 0) + (parseFloat(rec.Trans_Fat_Input_g__c) || 0);
        if (fatSum > (parseFloat(rec.Total_Fat_Input_g__c) || 0)) {
            this.validationMessage = '포화지방과 트랜스지방의 합이 총 지방 함량보다 큽니다.';
            return;
        }

        // 3. 서버 호출 (Apex)
        try {
            const result = await getCalculatedLabelData({ record: this.labelRecord });
        
            if (result && Object.keys(result).length > 0) {
                this.labelRecord = { ...result }; 
                this.drawLabel(true);
                this.showToast('성공', '데이터가 반영되었습니다.', 'success');
            } else {
                throw new Error('계산된 데이터가 비어 있습니다.');
            }
        } catch (error) {
            // 에러 상세 처리
            let errorMessage = '계산 실패';
            if (error.body && error.body.message) {
                errorMessage = error.body.message;
            } else if (error.message) {
                errorMessage = error.message;
            }
        
            this.validationMessage = '서버 오류: ' + errorMessage;
            this.showToast('오류', errorMessage, 'error');
        }
    }

    /**
     * [드로잉] 정렬 보완 및 초기값 방어 로직
     */
    drawLabel(hasData) {
        const container = this.template.querySelector('.svg-container');
        if (!container) return;

        const d = hasData ? this.labelRecord : {};
        
        // DV% 수치 정규화 (뻥튀기 방지)
        const pct = (v) => {
            if (v == null || v === 0) return '0';
            const val = parseFloat(v);
            return val < 1.1 ? Math.round(val).toString() : Math.round(val).toString();
        };

        container.innerHTML = `
            <svg id="label-svg" width="241" height="392" viewBox="0 0 241 392" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect x="0.5" y="0.5" width="240" height="391" stroke="black" stroke-width="1" fill="white"/>
                <g font-family="Helvetica, Arial, sans-serif" fill="black">
                    <text x="120" y="28" font-size="22" font-weight="900" text-anchor="middle">Nutrition Facts</text>
                    <line x1="10" y1="34" x2="231" y2="34" stroke="black" stroke-width="0.8"/>
                    <text x="120" y="48" font-size="11" text-anchor="middle">1 Serving(s) per container</text>
                    <text x="15" y="64" font-size="13" font-weight="bold">Serving size</text>
                    <text x="225" y="64" font-size="13" font-weight="bold" text-anchor="end">1 piece (${this.labelRecord.Serving_Size_Weight_g__c || 0}g)</text>
                    
                    <rect x="10" y="70" width="221" height="8" fill="black"/>
                    <text x="15" y="92" font-size="10" font-weight="bold">Amount Per Serving</text>
                    <text x="15" y="120" font-size="28" font-weight="900">Calories</text>
                    <text x="225" y="120" font-size="34" font-weight="900" text-anchor="end">${this.formatCalories(d.Calories_Disp__c)}</text>
                    
                    <rect x="10" y="128" width="221" height="4" fill="black"/>
                    <text x="225" y="140" font-size="10" font-weight="bold" text-anchor="end">%DV*</text>
                    <line x1="10" y1="144" x2="231" y2="144" stroke="black" stroke-width="1.2"/>
                    
                    <text x="15" y="156" font-size="10" font-weight="bold">Total Fat</text>
                    <text x="185" y="156" font-size="10" text-anchor="end">${this.formatFat(d.Total_Fat_Disp__c)}g</text>
                    <text x="225" y="156" font-size="10" font-weight="bold" text-anchor="end">${pct(d.Total_Fat_DV_Pct__c)}%</text>
                    
                    <line x1="20" y1="161" x2="231" y2="161" stroke="black" stroke-width="0.5"/>
                    <text x="25" y="171" font-size="9.5">Saturated Fat</text>
                    <text x="185" y="171" font-size="9.5" text-anchor="end">${this.formatFat(d.Saturated_Fat_Disp__c)}g</text>
                    <text x="225" y="171" font-size="9.5" font-weight="bold" text-anchor="end">${pct(d.Saturated_Fat_DV_Pct__c)}%</text>

                    <line x1="20" y1="176" x2="231" y2="176" stroke="black" stroke-width="0.5"/>
                    <text x="25" y="186" font-size="9.5">Trans Fat</text>
                    <text x="185" y="186" font-size="9.5" text-anchor="end">${this.formatFat(d.Trans_Fat_Disp__c)}g</text>

                    <line x1="10" y1="191" x2="231" y2="191" stroke="black" stroke-width="0.5"/>
                    <text x="15" y="202" font-size="10" font-weight="bold">Cholesterol</text>
                    <text x="185" y="202" font-size="10" text-anchor="end">${this.formatCholesterol(d.Cholesterol_Disp__c)}mg</text>
                    <text x="225" y="202" font-size="10" font-weight="bold" text-anchor="end">${pct(d.Cholesterol_DV_Pct__c)}%</text>

                    <line x1="10" y1="207" x2="231" y2="207" stroke="black" stroke-width="0.5"/>
                    <text x="15" y="218" font-size="10" font-weight="bold">Sodium</text>
                    <text x="185" y="218" font-size="10" text-anchor="end">${this.formatSodium(d.Sodium_Disp__c)}mg</text>
                    <text x="225" y="218" font-size="10" font-weight="bold" text-anchor="end">${pct(d.Sodium_DV_Pct__c)}%</text>

                    <line x1="10" y1="223" x2="231" y2="223" stroke="black" stroke-width="0.5"/>
                    <text x="15" y="234" font-size="10" font-weight="bold">Total Carbohydrate</text>
                    <text x="185" y="234" font-size="10" text-anchor="end">${this.formatG(d.Total_Carb_Disp__c)}g</text>
                    <text x="225" y="234" font-size="10" font-weight="bold" text-anchor="end">${pct(d.Total_Carb_DV_Pct__c)}%</text>

                    <line x1="20" y1="239" x2="231" y2="239" stroke="black" stroke-width="0.5"/>
                    <text x="25" y="249" font-size="9.5">Dietary Fiber</text>
                    <text x="185" y="249" font-size="9.5" text-anchor="end">${this.formatG(d.Fiber_Disp__c)}g</text>
                    <text x="225" y="249" font-size="9.5" font-weight="bold" text-anchor="end">${pct(d.Fiber_DV_Pct__c)}%</text>

                    <line x1="20" y1="254" x2="231" y2="254" stroke="black" stroke-width="0.5"/>
                    <text x="25" y="264" font-size="9.5">Total Sugars</text>
                    <text x="185" y="264" font-size="9.5" text-anchor="end">${this.formatG(d.Total_Sugars_Disp__c)}g</text>

                    <line x1="30" y1="269" x2="231" y2="269" stroke="black" stroke-width="0.5"/>
                    <text x="35" y="279" font-size="9">Includes ${this.formatG(d.Added_Sugars_Disp__c)}g Added Sugars</text>
                    <text x="225" y="279" font-size="9" font-weight="bold" text-anchor="end">${pct(d.Added_Sugars_DV_Pct__c)}%</text>

                    <line x1="10" y1="284" x2="231" y2="284" stroke="black" stroke-width="0.5"/>
                    <text x="15" y="295" font-size="10" font-weight="bold">Protein</text>
                    <text x="185" y="295" font-size="10" text-anchor="end">${this.formatG(d.Protein_Disp__c)}g</text>
                    <text x="225" y="295" font-size="10" font-weight="bold" text-anchor="end">${d.Display_Protein_DV__c ? pct(d.Protein_DV_Pct__c) + '%' : ''}</text>

                    <line x1="10" y1="305" x2="231" y2="305" stroke="black" stroke-width="4"/>
                    <text x="15" y="318" font-size="8.3">Vitamin D</text>
                    <text x="55" y="318" font-size="8.3">${this.formatVitaminD(d.Vit_D_Disp__c)}mcg</text>
                    <text x="110" y="318" font-size="8.3" text-anchor="end">${pct(d.Vit_D_DV_Pct__c)}%</text>
                    <text x="125" y="318" font-size="8.3">Calcium</text>
                    <text x="180" y="318" font-size="8.3">${this.formatMineral(d.Calcium_Disp__c)}mg</text>
                    <text x="225" y="318" font-size="8.3" text-anchor="end">${pct(d.Calcium_DV_Pct__c)}%</text>

                    <line x1="10" y1="324" x2="231" y2="324" stroke="black" stroke-width="0.5"/>
                    <text x="15" y="337" font-size="8.3">Iron</text>
                    <text x="55" y="337" font-size="8.3">${this.formatIron(d.Iron_Disp__c)}mg</text>
                    <text x="110" y="337" font-size="8.3" text-anchor="end">${pct(d.Iron_DV_Pc__c)}%</text>
                    <text x="125" y="337" font-size="8.3">Potassium</text>
                    <text x="180" y="337" font-size="8.3">${this.formatMineral(d.Potassium_Disp__c)}mg</text>
                    <text x="225" y="337" font-size="8.3" text-anchor="end">${pct(d.Potassium_DV_Pct__c)}%</text>

                    <line x1="10" y1="345" x2="231" y2="345" stroke="black" stroke-width="4"/>
                    <text x="15" y="358" font-size="7.6">*The % Daily Value (DV) tells you how much a nutrient in</text>
                    <text x="15" y="368" font-size="7.6">a serving of food contributes to a daily diet. 2,000</text>
                    <text x="15" y="378" font-size="7.6">calories a day is used for general nutrition advice.</text>
                </g>
            </svg>
        `;
    }

    /**
     * [다운로드] 초기 상태 및 특수문자 대응 안정화
     */
    downloadPNG() {
        const svgElement = this.template.querySelector('svg');
        if (!svgElement) return;

        const serializer = new XMLSerializer();
        const svgString = serializer.serializeToString(svgElement);
        const canvas = document.createElement('canvas');
        const img = new Image();

        canvas.width = 241 * 4;
        canvas.height = 392 * 4;

        img.onload = () => {
            const context = canvas.getContext('2d');
            context.clearRect(0, 0, canvas.width, canvas.height);
            context.scale(4, 4);
            context.drawImage(img, 0, 0);

            const pngUrl = canvas.toDataURL('image/png');
            const downloadLink = document.createElement('a');
            downloadLink.href = pngUrl;
            downloadLink.download = `${this.labelRecord.Name || 'label'}.png`;
            document.body.appendChild(downloadLink);
            downloadLink.click();
            document.body.removeChild(downloadLink);
        };
        
        // 인코딩을 통해 % 기호 등 특수문자로 인한 로딩 실패 방지
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgString);
    }

    /* -------------------------------------------------------------------------
    [포맷팅 함수군] 초기값(v || 0) 방어 및 Cholesterol 함수 추가
    ------------------------------------------------------------------------- */
    formatCalories(v) { return v ? Math.round(parseFloat(v)).toString() : '0'; }
    formatFat(v) { const n = parseFloat(v || 0); if (n < 0.5) return '0'; if (n < 5) return (Math.round(n * 2) / 2).toFixed(n % 1 === 0 ? 0 : 1); return Math.round(n).toString(); }
    formatSodium(v) { const n = parseFloat(v || 0); if (n < 5) return '0'; return (n <= 140 ? Math.round(n / 5) * 5 : Math.round(n / 10) * 10).toString(); }
    
    // [추가] Cholesterol 포맷팅 함수
    formatCholesterol(v) { const n = parseFloat(v || 0); if (n < 2) return '0'; if (n < 5) return '< 5'; return (Math.round(n / 5) * 5).toString(); }
    
    formatG(v) { const n = parseFloat(v || 0); if (n < 0.5) return '0'; return n < 1 ? '< 1' : Math.round(n).toString(); }
    formatVitaminD(v) { return parseFloat(v || 0).toFixed(1); }
    formatIron(v) { return parseFloat(v || 0).toFixed(1); }
    formatMineral(v) { return Math.round(parseFloat(v || 0)).toString(); }

    showToast(title, message, variant) {
        this.dispatchEvent(new ShowToastEvent({ title, message, variant }));
    }
}