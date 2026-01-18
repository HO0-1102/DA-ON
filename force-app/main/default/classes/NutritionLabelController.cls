/**
 * @description 저장 없이 메모리 상에서 83개 수식 필드 결과를 즉시 계산하는 컨트롤러입니다.
 */
public without sharing class NutritionLabelController {
    @AuraEnabled
    public static Nutrition_Data__c getCalculatedLabelData(Nutrition_Data__c record) {
        try {
            // 1. 제품명 기본값 설정 (화면 표시용)
            if (String.isBlank(record.Name)) {
                record.Name = 'Preview_' + System.now().format('yyyyMMdd_HHmm');
            }

            // 2. [핵심] recalculateFormulas를 사용하여 저장 없이 수식 계산
            // upsert나 SELECT 쿼리가 필요 없습니다.
            List<Nutrition_Data__c> tempRecords = new List<Nutrition_Data__c>{ record };
            Formula.recalculateFormulas(tempRecords);

            // 3. 계산 결과가 채워진 record를 그대로 반환
            // (SELECT 쿼리 없이도 모든 필드가 메모리에 채워진 상태로 돌아갑니다.)
            return tempRecords[0];

        } catch (Exception e) {
            // 필드명 오타나 수식 오류 시 구체적인 메시지 전달
            throw new AuraHandledException('계산 엔진 실행 오류: ' + e.getMessage());
        }
    }
}