import {CaMeasureUnit} from '../../ca-ingredient/model/ca-measure-unit.model';

export interface CaCocktailIngredient {
  id: string;
  ingredient: CaCocktailIngredient;
  count: number;
  measureUnit: CaMeasureUnit;
  isOptional: boolean;
  garnish: string;
}
